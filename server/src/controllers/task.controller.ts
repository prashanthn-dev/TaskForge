import { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";

const VALID_STATUSES = ["PENDING", "IN_PROGRESS", "COMPLETED"] as const;
type TaskStatus = (typeof VALID_STATUSES)[number];

function isValidStatus(value: unknown): value is TaskStatus {
  return (
    typeof value === "string" &&
    (VALID_STATUSES as readonly string[]).includes(value)
  );
}

export const getTasks = async (req: Request, res: Response) => {
  try {
    const tasks = await prisma.task.findMany({
      orderBy: { createdAt: "desc" },
    });

    res.json({
      success: true,
      message: "Tasks fetched successfully",
      tasks,
    });
  } catch (error) {
    console.error("Get tasks error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch tasks",
    });
  }
};

export const createTask = async (req: Request, res: Response) => {
  try {
    const { title, description, userId } = req.body;

    if (typeof title !== "string" || !title.trim() || !userId) {
      res.status(400).json({
        success: false,
        message: "Title and userId are required",
      });
      return;
    }

    if (title.trim().length > 191) {
      res.status(400).json({
        success: false,
        message: "Title must be 191 characters or less",
      });
      return;
    }

    const numericUserId = Number(userId);
    if (!Number.isInteger(numericUserId) || numericUserId < 1) {
      res.status(400).json({
        success: false,
        message: "userId must be a valid number",
      });
      return;
    }

    const task = await prisma.task.create({
      data: {
        title: title.trim(),
        description: typeof description === "string" ? description : null,
        userId: numericUserId,
      },
    });

    res.status(201).json({
      success: true,
      message: "Task created successfully",
      task,
    });
  } catch (error) {
    console.error("Create task error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create task",
    });
  }
};

export const updateTask = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({
        success: false,
        message: "Task id must be a valid number",
      });
      return;
    }

    if (!isValidStatus(status)) {
      res.status(400).json({
        success: false,
        message: "Status must be PENDING, IN_PROGRESS or COMPLETED",
      });
      return;
    }

    const updatedTask = await prisma.task.update({
      where: { id },
      data: { status },
    });

    res.status(200).json({
      success: true,
      message: "Task status updated successfully",
      task: updatedTask,
    });
  } catch (error) {
    // Prisma uses code P2025 when the record to update is not found
    if ((error as { code?: string })?.code === "P2025") {
      res.status(404).json({
        success: false,
        message: "Task not found",
      });
      return;
    }

    console.error("Update task error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update task",
    });
  }
};