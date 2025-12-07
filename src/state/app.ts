import { Option } from "effect"
import { Atom } from "@effect-atom/atom-react"
import { Course } from "../domain/Canvas"

export type AppStage = "LOGIN" | "COURSE_LIST" | "COURSE_MANAGER"

export const stageAtom = Atom.make<AppStage>("LOGIN")
export const activeCourseAtom = Atom.make(Option.none<Course>())

