import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { Schema } from "effect"
import { Course } from "../../src/domain/Canvas"
import { filterCoursesByAcademicYear, matchesAcademicYear } from "../../src/state/courseList"

const decodeCourse = Schema.decodeUnknownSync(Course)

const NullishString = Schema.NullOr(Schema.String)

const SnapshotTerm = Schema.Struct({
  id: Schema.Number,
  name: Schema.String
})

const SnapshotCourse = Schema.Struct({
  id: Schema.Number,
  name: Schema.String,
  course_code: Schema.optional(NullishString),
  sis_course_id: Schema.optional(NullishString),
  term: Schema.optional(Schema.NullOr(SnapshotTerm))
})

const SnapshotCourseToCourse = Schema.transform(SnapshotCourse, Course, {
  decode: (snapshot) => ({
    id: snapshot.id,
    name: snapshot.name,
    course_code: snapshot.course_code ?? undefined,
    sis_course_id: snapshot.sis_course_id ?? undefined,
    term: snapshot.term ? { id: snapshot.term.id, name: snapshot.term.name } : undefined
  }),
  encode: (course) => ({
    id: course.id,
    name: course.name,
    course_code: course.course_code ?? null,
    sis_course_id: course.sis_course_id ?? null,
    term: course.term ? { id: course.term.id, name: course.term.name } : null
  })
})

const decodeSnapshotCourse = Schema.decodeUnknownSync(SnapshotCourseToCourse)
const decodeCourses = Schema.decodeUnknownSync(Schema.Array(SnapshotCourseToCourse))

const coursesSnapshotUrl = new URL("../test_data/courses.json", import.meta.url)
const rawSnapshot = JSON.parse(readFileSync(coursesSnapshotUrl, "utf-8")) as {
  readonly courses: ReadonlyArray<any>
}

const courses = decodeCourses(rawSnapshot.courses)

if (courses.length < 2) {
  throw new Error("Expected at least two entries in tests/test_data/courses.json")
}


// TODO should be moved to state/courseList.ts ?
// also, why does this fn need `tokens` ? we only care to filter by year for now
const makeFilter = (label: string, ...tokens: ReadonlyArray<string>) => ({
  label,
  tokens: tokens.map((token) => token.toLowerCase())
})

const extractIds = (list: ReadonlyArray<Course>) =>
  list.map((course) => course.id).sort((a, b) => a - b)

describe("state/courseList matchesAcademicYear", () => {
  it("does not match a 1st year course (algo design, 2023-24) with academic year 2025-26", () => {
    const course = decodeCourse(rawSnapshot.courses[0])

    const filter = makeFilter("2025-2026", "2025-2026", "2025", "2026")


    expect(matchesAcademicYear(course, filter)).toBe(false)
  })

  it("matches the blockchains course with academic year 2025-2026", () => {
    const course = decodeCourse(rawSnapshot.courses[1])

    const filter = makeFilter("2025-2026", "2025-2026", "2025", "2026")

    expect(matchesAcademicYear(course, filter)).toBe(true)
  })
})

describe("state/courseList filtering logic (simulating coursesResultAtom)", () => {
  it("filters courses using the hardcoded 2025-2026 filter", () => {
    const filter = makeFilter("2025-2026", "2025-2026", "2025", "2026")
    const filteredCourses = filterCoursesByAcademicYear(courses, filter)
    const filteredIds = extractIds(filteredCourses)

    expect(filteredIds).toEqual([25779, 25809, 25810, 25812, 25839, 25840, 25842, 27249])
  })
})

