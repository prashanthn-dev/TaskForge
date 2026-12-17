import { Router } from "express";
import { getTasks, createTask, updateTask } from "../controllers/task.controller.js";

const router = Router();

router.get("/", getTasks);
router.post("/", createTask);
router.put("/:id", updateTask);

export default router;