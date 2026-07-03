const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Op, Sequelize } = require('sequelize');
const { User, Post, Follow, Like, Comment } = require('../models');
const auth = require('../middleware/auth');

// Multer Storage Configuration for Avatar Uploads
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
    cb(null, 'avatar-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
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

// Update Profile
router.put('/profile', auth, upload.single('avatar'), async (req, res) => {
  try {
    const { bio } = req.body;
    const user = await User.findByPk(req.user.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (bio !== undefined) {
      user.bio = bio;
    }

    if (req.file) {
      // Delete old avatar if it exists and is an uploaded file (rather than api.dicebear)
      if (user.avatarUrl && user.avatarUrl.startsWith('/uploads/')) {
        const oldAvatarPath = path.join(__dirname, '..', 'public', user.avatarUrl);
        if (fs.existsSync(oldAvatarPath)) {
          fs.unlinkSync(oldAvatarPath);
        }
      }
      user.avatarUrl = `/uploads/${req.file.filename}`;
    }

    await user.save();

    return res.json({
      message: 'Profile updated successfully.',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
      }
    });
  } catch (error) {
    console.error('Update Profile Error:', error);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// Get follow suggestions (users we do not follow yet)
router.get('/suggestions', auth, async (req, res) => {
  try {
    const currentUser = await User.findByPk(req.user.id, {
      include: [{ model: User, as: 'Following', attributes: ['id'] }]
    });

    const followingIds = currentUser.Following.map(u => u.id);
    followingIds.push(req.user.id); // exclude self

    const suggestions = await User.findAll({
      where: {
        id: {
          [Op.notIn]: followingIds
        }
      },
      attributes: ['id', 'username', 'avatarUrl', 'bio'],
      limit: 5,
      order: Sequelize.literal('RANDOM()') // SQLite random sort
    });

    return res.json({ suggestions });
  } catch (error) {
    console.error('Suggestions Error:', error);
    return res.status(500).json({ error: 'Failed to fetch suggestions.' });
  }
});

// Search users by username autocomplete
router.get('/search/query', auth, async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.trim() === '') {
      return res.json({ users: [] });
    }
    const users = await User.findAll({
      where: {
        username: {
          [Op.like]: `%${q}%`
        },
        id: {
          [Op.ne]: req.user.id
        }
      },
      attributes: ['id', 'username', 'avatarUrl', 'bio'],
      limit: 5
    });
    return res.json({ users });
  } catch (error) {
    console.error('Search Users Error:', error);
    return res.status(500).json({ error: 'Failed to search users.' });
  }
});

const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'fallback-super-secret-key-change-in-prod';

// Get user profile details & posts (publicly accessible)
router.get('/:username', async (req, res) => {
  try {
    const { username } = req.params;

    // Optional auth extraction
    let currentUser = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        currentUser = await User.findByPk(decoded.id);
      } catch (err) {
        // Ignore invalid token
      }
    }

    const targetUser = await User.findOne({
      where: { username },
      include: [
        { model: User, as: 'Followers', attributes: ['id'] },
        { model: User, as: 'Following', attributes: ['id'] },
      ]
    });

    if (!targetUser) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const followersCount = targetUser.Followers ? targetUser.Followers.length : 0;
    const followingCount = targetUser.Following ? targetUser.Following.length : 0;
    const isFollowing = currentUser && targetUser.Followers ? targetUser.Followers.some(f => f.id === currentUser.id) : false;
    const postsCount = await Post.count({ where: { userId: targetUser.id } });

    // Fetch user posts
    const posts = await Post.findAll({
      where: { userId: targetUser.id },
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

    return res.json({
      user: {
        id: targetUser.id,
        username: targetUser.username,
        bio: targetUser.bio,
        avatarUrl: targetUser.avatarUrl,
        followersCount,
        followingCount,
        postsCount,
        isFollowing,
        isSelf: currentUser ? targetUser.id === currentUser.id : false
      },
      posts: postsList
    });
  } catch (error) {
    console.error('Fetch Profile Error:', error);
    return res.status(500).json({ error: 'Failed to fetch profile details.' });
  }
});

// Toggle follow/unfollow
router.post('/:id/follow', auth, async (req, res) => {
  try {
    const followingId = parseInt(req.params.id);
    const followerId = req.user.id;

    if (followingId === followerId) {
      return res.status(400).json({ error: 'You cannot follow yourself.' });
    }

    const targetUser = await User.findByPk(followingId);
    if (!targetUser) {
      return res.status(404).json({ error: 'User to follow not found.' });
    }

    const existingFollow = await Follow.findOne({ where: { followerId, followingId } });

    let isFollowing = false;
    if (existingFollow) {
      // Unfollow
      await existingFollow.destroy();
      isFollowing = false;
    } else {
      // Follow
      await Follow.create({ followerId, followingId });
      isFollowing = true;
    }

    // Recalculate followers/following counts
    const followersCount = await Follow.count({ where: { followingId } });
    const followingCount = await Follow.count({ where: { followerId } });

    return res.json({
      message: isFollowing ? 'Followed successfully.' : 'Unfollowed successfully.',
      isFollowing,
      followersCount,
      followingCount
    });
  } catch (error) {
    console.error('Toggle Follow Error:', error);
    return res.status(500).json({ error: 'Failed to toggle follow state.' });
  }
});

module.exports = router;
