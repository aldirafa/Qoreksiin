import { createContext, useContext } from "react";
import type { ExamObjectives } from "@/types/objectives";

/** The open exam's learning objectives, for components deep in the results (student reports). */
export const ObjectivesContext = createContext<ExamObjectives | undefined>(undefined);

export function useExamObjectives(): ExamObjectives | undefined {
  return useContext(ObjectivesContext);
}
