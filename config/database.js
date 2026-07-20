const { Sequelize } = require('sequelize');
const path = require('path');

let sequelize;

// If DATABASE_URL or POSTGRES_URL environment variables are provided (production / hosting)
const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;

if (dbUrl) {
  sequelize = new Sequelize(dbUrl, {
    dialect: 'postgres',
    protocol: 'postgres',
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false // Neon, Supabase, Vercel Postgres require SSL
      }
    },
    logging: false
  });
} else {
  // Fallback to local SQLite for development
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: path.join(__dirname, '..', 'database.sqlite'),
    logging: false
  });
}

module.exports = sequelize;
