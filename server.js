const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const { sequelize, User, Post, Comment, Like, Follow } = require('./models');

// Initialize Express
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend static files
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/comments', require('./routes/comments'));
app.use('/api/users', require('./routes/users'));

// Redirect all non-API requests to index.html (SPA fallback)
app.get('/*splat', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Database Seeder
async function seedDatabase() {
  const userCount = await User.count();
  if (userCount > 0) {
    console.log('Database already has data. Skipping seeding.');
    return;
  }

  console.log('Seeding mock data for a rich first-run experience...');

  // Create users
  const passwordHash = await bcrypt.hash('password123', 10);
  
  const alice = await User.create({
    username: 'alice',
    email: 'alice@example.com',
    password: passwordHash,
    bio: 'Software engineer & tech enthusiast. Coffee addict. ☕💻',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=alice'
  });

  const bob = await User.create({
    username: 'bob',
    email: 'bob@example.com',
    password: passwordHash,
    bio: 'Exploring the world one pixel at a time. Graphic designer. 🎨📸',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=bob'
  });

  const charlie = await User.create({
    username: 'charlie',
    email: 'charlie@example.com',
    password: passwordHash,
    bio: 'Outdoor explorer. Travel blogger. Seeking the next adventure! 🏔️✨',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=charlie'
  });

  // Create posts
  const post1 = await Post.create({
    userId: alice.id,
    content: 'Just launched our brand new social network application! Built from scratch using Express, SQLite, and a custom glassmorphism design system. Let me know what you think of this premium layout! 🚀✨',
  });

  const post2 = await Post.create({
    userId: bob.id,
    content: 'Staring at a blank screen trying to design the perfect interface. Sometimes simplicity is the ultimate sophistication. What do you all think? 🤔',
  });

  const post3 = await Post.create({
    userId: charlie.id,
    content: 'Catching the sunset over the ridge this evening. Nature never fails to amaze. 🌅⛰️ Ready for the weekend hike!',
  });

  // Create followers
  await Follow.create({ followerId: alice.id, followingId: bob.id });     // Alice follows Bob
  await Follow.create({ followerId: alice.id, followingId: charlie.id }); // Alice follows Charlie
  await Follow.create({ followerId: bob.id, followingId: alice.id });     // Bob follows Alice
  await Follow.create({ followerId: charlie.id, followingId: alice.id }); // Charlie follows Alice

  // Create Likes
  await Like.create({ userId: bob.id, postId: post1.id });
  await Like.create({ userId: charlie.id, postId: post1.id });
  await Like.create({ userId: alice.id, postId: post2.id });
  await Like.create({ userId: alice.id, postId: post3.id });
  await Like.create({ userId: bob.id, postId: post3.id });

  // Create Comments
  await Comment.create({
    userId: bob.id,
    postId: post1.id,
    content: 'Wow, this looks absolutely stunning Alice! The transitions are so smooth. 🔥'
  });

  await Comment.create({
    userId: charlie.id,
    postId: post1.id,
    content: 'Totally agreed! The glassmorphism and the dark mode look incredibly premium. Great work!'
  });

  await Comment.create({
    userId: alice.id,
    postId: post3.id,
    content: 'Amazing shot Charlie! Hope I can join the next hike!'
  });

  console.log('Database seeded successfully!');
}

// Start Server after sync
sequelize.sync({ force: false }) // Keep false to persist data across restarts
  .then(async () => {
    console.log('Database synced successfully.');
    await seedDatabase();
    if (!process.env.VERCEL) {
      app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
      });
    }
  })
  .catch(err => {
    console.error('Failed to sync database:', err);
  });

module.exports = app;
