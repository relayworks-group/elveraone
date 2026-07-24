/** @type {Object<string, import('sequelize').Options>} */
const config = {
  development: {
    username: process.env.DB_USER || 'elvera',
    password: process.env.DB_PASSWORD || 'elvera',
    database: process.env.DB_NAME || 'elvera_dev',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    dialect: 'mysql',
    logging: false,
    define: {
      underscored: true,
      timestamps: true,
    },
  },
  test: {
    username: process.env.DB_USER || 'elvera',
    password: process.env.DB_PASSWORD || 'elvera',
    database: process.env.DB_NAME || 'elvera_test',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    dialect: 'mysql',
    logging: false,
    define: {
      underscored: true,
      timestamps: true,
    },
  },
  staging: {
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'elvera_staging',
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '3306', 10),
    dialect: 'mysql',
    logging: false,
    pool: { min: 2, max: 10 },
    define: {
      underscored: true,
      timestamps: true,
    },
  },
  production: {
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'elvera_prod',
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '3306', 10),
    dialect: 'mysql',
    logging: false,
    pool: { min: 5, max: 20 },
    define: {
      underscored: true,
      timestamps: true,
    },
  },
};

export default config;
