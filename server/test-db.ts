
import { prisma } from "./lib/prisma";

async function testConnection() {
  try {
    await prisma.$connect();
    console.log("MySQL connected successfully!");
  } catch (error) {
    console.error("Database connection failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

testConnection();
