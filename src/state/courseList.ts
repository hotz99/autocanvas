import { Atom, Result } from "@effect-atom/atom-react"
import { Chunk, Data, Effect, Stream } from "effect"
import { Course } from "../domain/Canvas"
import { CanvasClient } from "../services/CanvasClient"
import { runtimeAtom } from "./runtime"

export interface AcademicYearPredicate {
  readonly label: string
}

export const makeAcademicYearPredicate = (label: string): AcademicYearPredicate => ({ label })

export const computeAcademicYearFilter = (): AcademicYearPredicate => {
  const now = new Date()
  const currentYear = now.getFullYear()
  const label =
    now.getMonth() >= 6
      ? `${currentYear}-${currentYear + 1}`
      : `${currentYear - 1}-${currentYear}`
  return makeAcademicYearPredicate(label)
}

export const matchesAcademicYear = (course: Course, predicate: AcademicYearPredicate) => {
  // TODO only `course.name` seems valid as a candidate field, should be safe to discard remaining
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

class LoadCoursesError extends Data.TaggedError("LoadCoursesError")<{
  message: string
}> { }


// `Context` is both callable and has a `get` method:
//   <A>(atom: Atom<A>): A        // direct invocation
//   get<A>(atom: Atom<A>): A     // method form
// `get` passed here is a runtime accessor that can be called as `get(atom)` or `get.get(atom)`, both yielding the current value
// `get` itself is not a closure; the surrounding function `closureFn`is, because it captures external bindings
// `get` is injected by `runtime.atom` at construction time
const closureFn = (get: Atom.Context) => {
  // use accessor function `get()` to synchronously read another atom’s current value
  const academicYear = get(academicYearAtom)

  const loadCourses =
    Effect.gen(function* () {
      const canvasClient = yield* CanvasClient

      // network request, streaming, filtering, collecting
      return yield* canvasClient.getCourses.pipe(
        Stream.filter(c => matchesAcademicYear(c, academicYear)),
        Stream.runCollect,
        Effect.map(chunk => Chunk.toReadonlyArray(chunk))
      )
    }).pipe(
      Effect.mapError((e) =>
        new LoadCoursesError({
          message: e instanceof Error ? e.message : String(e)
        })
      )
    )

  return loadCourses

}

// `keepAlive` ensures atom persists even without subscribers
export const coursesResultAtom = runtimeAtom.atom(closureFn).pipe(Atom.keepAlive)
