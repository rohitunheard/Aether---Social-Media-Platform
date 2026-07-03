const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Op } = require('sequelize');
const { Post, User, Like, Comment, Follow } = require('../models');
const auth = require('../middleware/auth');

// Multer Storage Configuration for Image Uploads
const uploadDir = path.join(__dirname, '..', 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|gif|webp/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error('Images only (jpeg, jpg, png, gif, webp)'));
  }
});

const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'fallback-super-secret-key-change-in-prod';

// Fetch feed (Explore or Following)
router.get('/', async (req, res) => {
  try {
    const { feed } = req.query; // 'explore' or 'following'
    let whereClause = {};

    // Determine current user if JWT token is provided (optional auth)
    let currentUser = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        currentUser = await User.findByPk(decoded.id);
      } catch (err) {
        // Invalid token is ignored for explore feed
      }
    }

    if (feed === 'following') {
      if (!currentUser) {
        return res.status(401).json({ error: 'Access denied. Sign in to view your following feed.' });
      }

      const userWithFollowing = await User.findByPk(currentUser.id, {
        include: [{ model: User, as: 'Following', attributes: ['id'] }]
      });
      const followingIds = userWithFollowing.Following.map(u => u.id);
      
      // Include current user's posts in their feed as well
      followingIds.push(currentUser.id);
      
      whereClause = {
        userId: {
          [Op.in]: followingIds
        }
      };
    }

    const posts = await Post.findAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'avatarUrl']
        },
        {
          model: Like,
          attributes: ['userId']
        },
        {
          model: Comment,
          attributes: ['id']
        }
      ],
      order: [['createdAt', 'DESC']],
    });

    const postsList = posts.map(post => {
      const postJSON = post.toJSON();
      const likesCount = postJSON.Likes ? postJSON.Likes.length : 0;
      const commentsCount = postJSON.Comments ? postJSON.Comments.length : 0;
      const isLiked = currentUser && postJSON.Likes ? postJSON.Likes.some(like => like.userId === currentUser.id) : false;

      delete postJSON.Likes;
      delete postJSON.Comments;

      return {
        ...postJSON,
        likesCount,
        commentsCount,
        isLiked
      };
    });

    return res.json({ posts: postsList });
  } catch (error) {
    console.error('Fetch Feed Error:', error);
    return res.status(500).json({ error: 'Failed to fetch posts.' });
  }
});

// Create new post
router.post('/', auth, upload.single('image'), async (req, res) => {
  try {
    const { content } = req.body;
    
    if (!content || content.trim() === '') {
      return res.status(400).json({ error: 'Post content cannot be empty.' });
    }

    let imageUrl = null;
    if (req.file) {
      // Relative path for frontend serving
      imageUrl = `/uploads/${req.file.filename}`;
    }

    const post = await Post.create({
      content,
      imageUrl,
      userId: req.user.id
    });

    // Fetch the created post with user details
    const fullPost = await Post.findByPk(post.id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'avatarUrl']
        }
      ]
    });

    const postJSON = fullPost.toJSON();
    postJSON.likesCount = 0;
    postJSON.commentsCount = 0;
    postJSON.isLiked = false;

    return res.status(201).json({
      message: 'Post created successfully.',
      post: postJSON
    });
  } catch (error) {
    console.error('Create Post Error:', error);
    return res.status(500).json({ error: 'Failed to create post.' });
  }
});

// Delete Post
router.delete('/:id', auth, async (req, res) => {
  try {
    const post = await Post.findByPk(req.params.id);
    
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    // Verify ownership
    if (post.userId !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized to delete this post.' });
    }

    // Delete uploaded image if it exists
    if (post.imageUrl) {
      const imagePath = path.join(__dirname, '..', 'public', post.imageUrl);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    await post.destroy();
    return res.json({ message: 'Post deleted successfully.' });
  } catch (error) {
    console.error('Delete Post Error:', error);
    return res.status(500).json({ error: 'Failed to delete post.' });
  }
});

// Toggle Like
router.post('/:id/like', auth, async (req, res) => {
  try {
    const postId = req.params.id;
    const userId = req.user.id;

    const post = await Post.findByPk(postId);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    const existingLike = await Like.findOne({ where: { postId, userId } });

    let isLiked = false;
    if (existingLike) {
      // Unlike
      await existingLike.destroy();
      isLiked = false;
    } else {
      // Like
      await Like.create({ postId, userId });
      isLiked = true;
    }

    const likesCount = await Like.count({ where: { postId } });

    return res.json({
      message: isLiked ? 'Post liked.' : 'Post unliked.',
      isLiked,
      likesCount
    });
  } catch (error) {
    console.error('Toggle Like Error:', error);
    return res.status(500).json({ error: 'Failed to toggle like.' });
  }
});

module.exports = router;
