const express = require('express');
const router = express.Router();
const { Comment, Post, User } = require('../models');
const auth = require('../middleware/auth');

// Get comments for a post
router.get('/post/:postId', async (req, res) => {
  try {
    const comments = await Comment.findAll({
      where: { postId: req.params.postId },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'avatarUrl']
        }
      ],
      order: [['createdAt', 'ASC']]
    });

    return res.json({ comments });
  } catch (error) {
    console.error('Fetch Comments Error:', error);
    return res.status(500).json({ error: 'Failed to fetch comments.' });
  }
});

// Add comment to a post
router.post('/post/:postId', auth, async (req, res) => {
  try {
    const { content } = req.body;
    const postId = req.params.postId;

    if (!content || content.trim() === '') {
      return res.status(400).json({ error: 'Comment content cannot be empty.' });
    }

    const post = await Post.findByPk(postId);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    const comment = await Comment.create({
      content,
      postId,
      userId: req.user.id
    });

    const fullComment = await Comment.findByPk(comment.id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'avatarUrl']
        }
      ]
    });

    return res.status(201).json({
      message: 'Comment added successfully.',
      comment: fullComment
    });
  } catch (error) {
    console.error('Add Comment Error:', error);
    return res.status(500).json({ error: 'Failed to add comment.' });
  }
});

// Delete a comment
router.delete('/:id', auth, async (req, res) => {
  try {
    const comment = await Comment.findByPk(req.params.id, {
      include: [{ model: Post }]
    });

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found.' });
    }

    // Verify ownership: User who commented OR Post owner can delete comments
    const isCommentOwner = comment.userId === req.user.id;
    const isPostOwner = comment.Post && comment.Post.userId === req.user.id;

    if (!isCommentOwner && !isPostOwner) {
      return res.status(403).json({ error: 'Unauthorized to delete this comment.' });
    }

    await comment.destroy();
    return res.json({ message: 'Comment deleted successfully.' });
  } catch (error) {
    console.error('Delete Comment Error:', error);
    return res.status(500).json({ error: 'Failed to delete comment.' });
  }
});

module.exports = router;
