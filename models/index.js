const sequelize = require('../config/database');
const User = require('./User');
const Post = require('./Post');
const Comment = require('./Comment');
const Like = require('./Like');
const Follow = require('./Follow');

// User <-> Post
User.hasMany(Post, { foreignKey: 'userId', onDelete: 'CASCADE' });
Post.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Post <-> Comment
Post.hasMany(Comment, { foreignKey: 'postId', onDelete: 'CASCADE' });
Comment.belongsTo(Post, { foreignKey: 'postId' });

// User <-> Comment
User.hasMany(Comment, { foreignKey: 'userId', onDelete: 'CASCADE' });
Comment.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Post <-> Like
Post.hasMany(Like, { foreignKey: 'postId', onDelete: 'CASCADE' });
Like.belongsTo(Post, { foreignKey: 'postId' });

// User <-> Like
User.hasMany(Like, { foreignKey: 'userId', onDelete: 'CASCADE' });
Like.belongsTo(User, { foreignKey: 'userId' });

// User <-> User (Follow System)
User.belongsToMany(User, { 
  as: 'Followers', 
  through: Follow, 
  foreignKey: 'followingId', 
  otherKey: 'followerId' 
});
User.belongsToMany(User, { 
  as: 'Following', 
  through: Follow, 
  foreignKey: 'followerId', 
  otherKey: 'followingId' 
});

module.exports = {
  sequelize,
  User,
  Post,
  Comment,
  Like,
  Follow,
};
