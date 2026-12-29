import { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";

const VALID_STATUSES = ["PENDING", "IN_PROGRESS", "COMPLETED"] as const;
type TaskStatus = (typeof VALID_STATUSES)[number];

const VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
type TaskPriority = (typeof VALID_PRIORITIES)[number];

function isValidStatus(value: unknown): value is TaskStatus {
  return (
    typeof value === "string" &&
    (VALID_STATUSES as readonly string[]).includes(value)
  );
}

function isValidPriority(value: unknown): value is TaskPriority {
  return (
    typeof value === "string" &&
    (VALID_PRIORITIES as readonly string[]).includes(value)
  );
}

// Accepts "YYYY-MM-DD", or null / "" to clear the date
function parseDueDate(
  value: unknown
): { ok: true; value: Date | null } | { ok: false } {
  if (value === null || value === "") {
    return { ok: true, value: null };
  }

  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { ok: false };
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  // Rejects impossible dates such as 2027-02-31
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return { ok: false };
  }

  return { ok: true, value: date };
}

const DUE_DATE_MESSAGE = "Due date must be a real date like 2027-01-15";
const PRIORITY_MESSAGE = "Priority must be LOW, MEDIUM or HIGH";

export const getTasks = async (req: Request, res: Response) => {
  try {
    const userId = req.userId as number;

    const tasks = await prisma.task.findMany({
      where: { userId },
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
    const userId = req.userId as number;
    const { title, description, dueDate, priority } = req.body ?? {};

    if (typeof title !== "string" || !title.trim()) {
      res.status(400).json({
        success: false,
        message: "Title is required",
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

    let parsedDueDate: Date | null = null;

    if (dueDate !== undefined) {
      const result = parseDueDate(dueDate);

      if (!result.ok) {
        res.status(400).json({
          success: false,
          message: DUE_DATE_MESSAGE,
        });
        return;
      }

      parsedDueDate = result.value;
    }

    let taskPriority: TaskPriority = "MEDIUM";

    if (priority !== undefined) {
      if (!isValidPriority(priority)) {
        res.status(400).json({
          success: false,
          message: PRIORITY_MESSAGE,
        });
        return;
      }

      taskPriority = priority;
    }

    const task = await prisma.task.create({
      data: {
        title: title.trim(),
        description: typeof description === "string" ? description : null,
        dueDate: parsedDueDate,
        priority: taskPriority,
        userId,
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
    const userId = req.userId as number;
    const id = Number(req.params.id);
    const { status, title, description, dueDate, priority } = req.body ?? {};

    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({
        success: false,
        message: "Task id must be a valid number",
      });
      return;
    }

    const data: {
      status?: TaskStatus;
      title?: string;
      description?: string | null;
      dueDate?: Date | null;
      priority?: TaskPriority;
    } = {};

    if (status !== undefined) {
      if (!isValidStatus(status)) {
        res.status(400).json({
          success: false,
          message: "Status must be PENDING, IN_PROGRESS or COMPLETED",
        });
        return;
      }
      data.status = status;
    }

    if (title !== undefined) {
      if (
        typeof title !== "string" ||
        !title.trim() ||
        title.trim().length > 191
      ) {
        res.status(400).json({
          success: false,
          message: "Title must be between 1 and 191 characters",
        });
        return;
      }
      data.title = title.trim();
    }

    if (description !== undefined) {
      if (description !== null && typeof description !== "string") {
        res.status(400).json({
          success: false,
          message: "Description must be text",
        });
        return;
      }
      data.description = description;
    }

    if (dueDate !== undefined) {
      const result = parseDueDate(dueDate);

      if (!result.ok) {
        res.status(400).json({
          success: false,
          message: DUE_DATE_MESSAGE,
        });
        return;
      }

      data.dueDate = result.value;
    }

    if (priority !== undefined) {
      if (!isValidPriority(priority)) {
        res.status(400).json({
          success: false,
          message: PRIORITY_MESSAGE,
        });
        return;
      }

      data.priority = priority;
    }

    if (Object.keys(data).length === 0) {
      res.status(400).json({
        success: false,
        message: "Nothing to update",
      });
      return;
    }

    // Matching on userId too means you can only change your own tasks
    const updatedTask = await prisma.task.update({
      where: { id, userId },
      data,
    });

    res.status(200).json({
      success: true,
      message: "Task updated successfully",
      task: updatedTask,
    });
  } catch (error) {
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

export const deleteTask = async (req: Request, res: Response) => {
  try {
    const userId = req.userId as number;
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({
        success: false,
        message: "Task id must be a valid number",
      });
      return;
    }

    await prisma.task.delete({
      where: { id, userId },
    });

    res.status(200).json({
      success: true,
      message: "Task deleted successfully",
    });
  } catch (error) {
    if ((error as { code?: string })?.code === "P2025") {
      res.status(404).json({
        success: false,
        message: "Task not found",
      });
      return;
    }

    console.error("Delete task error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete task",
    });
  }
};