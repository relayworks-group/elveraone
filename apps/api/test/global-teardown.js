export default async function globalTeardown() {
  // Close any global handles that would otherwise keep the process open.
  // (Sequelize + Redis are owned by individual test files and closed there.)
}
