import React from "react"
import { Box, Text, useStdout } from "ink"
import SelectInput from "ink-select-input"
import Spinner from "ink-spinner"
import { Result, useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { Course } from "../domain/Canvas"
import { Cause } from "effect"
import { academicYearAtom, coursesResultAtom } from "../state/CourseList"
import { selectCourseAtomFn } from "../state/App"

export const CourseList: React.FC = () => {
  const academicYear = useAtomValue(academicYearAtom)
  const coursesResult = useAtomValue(coursesResultAtom)
  const selectCourse = useAtomSet(selectCourseAtomFn)
  const { stdout } = useStdout()

  const terminalHeight = stdout?.rows ?? 24
  const listLimit = Math.max(3, terminalHeight - 6)

  return Result.match(coursesResult, {
    onInitial: () => (
      <Box>
        <Text color="green">
          <Spinner type="dots" /> Loading courses...
        </Text>
      </Box>
    ),
    onFailure: ({ cause }) => <Text color="red">Error loading courses: {Cause.pretty(cause)}</Text>,
    onSuccess: ({ value: courses }) => {
      if (courses.length === 0) {
        return <Text>No courses found.</Text>
      }

      const courseItems = courses.map((course) => ({
        label: `[${course.id}] ${course.name} (${course.term?.name ?? "No Term"})`,
        value: course,
        key: course.id.toString()
      }))

      return (
        <Box flexDirection="column" borderStyle="round" padding={1} borderColor="cyan">
          <Box marginBottom={1}>
            <Text bold>Select a Course</Text>
          </Box>
          <Box marginBottom={1}>
            <Text color="grey">Showing courses for academic year {academicYear.label}</Text>
          </Box>
          <SelectInput<Course>
            items={courseItems}
            limit={listLimit}
            onSelect={(item) => selectCourse(item.value)}
          />
        </Box>
      )
    }
  })
}
