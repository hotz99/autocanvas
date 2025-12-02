import { Atom, Result } from "@effect-atom/atom-react"
import { Chunk, Effect, Stream } from "effect"
import { Course } from "../domain/Canvas"
import { CanvasClient } from "../services/CanvasClient"
import { runtime } from "./runtime"

export interface AcademicYearPredicate {
  readonly label: string
  readonly tokens: ReadonlyArray<string>
}

// our uni's format for `course.term.name` is eg. `"2024_500 Period 5"`
const UNI_TERM_TOKEN_REGEX = /20\d{2}(?:\s*[-_/]\s*(?:20)?\d{2,4})?/g

export const computeAcademicYearFilter = (): AcademicYearPredicate => {
  const now = new Date()
  const currentYear = now.getFullYear()
  const normalizedLabel =
    now.getMonth() >= 6
      ? `${currentYear}-${currentYear + 1}`
      : `${currentYear - 1}-${currentYear}`
  const tokens = new Set<string>([
    normalizedLabel,
    currentYear.toString(),
    (currentYear - 1).toString(),
    (currentYear + 1).toString()
  ])
  return {
    label: normalizedLabel,
    tokens: Array.from(tokens).map((token) => token.toLowerCase())
  }
}

export const matchesAcademicYear = (course: Course, predicate: AcademicYearPredicate) => {
  const candidateFields = [course.sis_course_id, course.name, course.term?.name]
  const hasMetadata = candidateFields.some((field) => typeof field === "string" && field.length > 0)

  const academicYearRegex = /\d{4}-\d{4}/
  for (const field of candidateFields) {
    if (!field) continue
    const match = field.match(academicYearRegex)
    if (match && predicate.label === match[0]) {
      return true
    }
  }

  return !hasMetadata
}

// TODO this can certainly be more idiomatic
export const filterCoursesByAcademicYear = (
  courses: Iterable<Course>,
  predicate: AcademicYearPredicate
): ReadonlyArray<Course> => {
  const results: Course[] = []
  for (const course of courses) {
    if (matchesAcademicYear(course, predicate)) {
      results.push(course)
    }
  }
  return results
}

export const academicYearAtom = Atom.make(computeAcademicYearFilter).pipe(Atom.keepAlive)

export const coursesResultAtom = runtime.atom((get) => {
  const academicYear = get(academicYearAtom)

  const loadCourses = Effect.gen(function* () {
    const canvasClient = yield* CanvasClient

    const courses = yield* canvasClient.getCourses.pipe(
      Stream.filter((course) => matchesAcademicYear(course, academicYear)),
      Stream.runCollect,
      Effect.map((chunk) => Chunk.toReadonlyArray(chunk) as readonly Course[])
    )

    return courses
  }).pipe(
    Effect.catchAll((error) =>
      Effect.fail(error instanceof Error ? error : new Error(String(error)))
    )
  )

  return loadCourses
}).pipe(Atom.keepAlive)
