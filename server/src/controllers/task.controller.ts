import { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";

export const getTasks = async (req: Request, res: Response) => {
  try {
    const tasks = await prisma.task.findMany();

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

    if (!title || !userId) {
      res.status(400).json({
        success: false,
        message: "Title and userId are required",
      });
      return;
    }

    const task = await prisma.task.create({
      data: {
        title,
        description,
        userId: Number(userId),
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
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
export const updateTask = async (req: Request, res: Response) => {
  console.log("UPDATE TASK CONTROLLER REACHED");
  try {
    const { id } = req.params;
    const { status } = req.body;

    const updatedTask = await prisma.task.update({
      where: { id: Number(id) },
      data: { status },
    });

    res.status(200).json({
      success: true,
      message: "Task status updated successfully",
      task: updatedTask,
    });
  } catch (error) {
    console.error("UPDATE TASK ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update task",
    });
  }
};