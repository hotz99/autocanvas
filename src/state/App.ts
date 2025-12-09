import { Option, Effect } from "effect"
import { Atom } from "@effect-atom/atom-react"
import { Course } from "../domain/Canvas"
import { runtimeAtom } from "./Runtime"

export type AppStage = "LOGIN" | "COURSE_LIST" | "COURSE_MANAGER"

export const stageAtom = Atom.make<AppStage>("LOGIN")
export const activeCourseAtom = Atom.make(Option.none<Course>())

export const selectCourseAtomFn = runtimeAtom.fn<Course>()((course) =>
  Effect.gen(function* () {
    yield* Atom.set(activeCourseAtom, Option.some(course))
    yield* Atom.set(stageAtom, "COURSE_MANAGER")
  })
)

export const backToCourseListAtomFn = runtimeAtom.fn(() =>
  Atom.set(stageAtom, "COURSE_LIST")
)

