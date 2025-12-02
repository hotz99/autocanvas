import React from "react"
import { Box, Text, useStdout } from "ink"
import SelectInput from "ink-select-input"
import Spinner from "ink-spinner"
import { Result, useAtomValue } from "@effect-atom/atom-react"
import { Course } from "../domain/Canvas"
import { Cause } from "effect"
import { academicYearAtom, coursesResultAtom } from "../state/courseList"

interface CourseListProps {
  onSelectCourse: (course: Course) => void
}

export const CourseList: React.FC<CourseListProps> = ({ onSelectCourse }) => {
  const academicYear = useAtomValue(academicYearAtom)
  const coursesResult = useAtomValue(coursesResultAtom)
  const { stdout } = useStdout()

  if (stdout) console.log("TERMINAL HEIGHT: ", stdout!.rows);

  const terminalHeight = stdout?.rows ?? 24
  const listLimit = Math.max(3, terminalHeight - 18)

  return Result.match(coursesResult, {
    onInitial: () => (
      <Box>
        <Text color="green">
          <Spinner type="dots" /> Loading courses...
        </Text>
      </Box>
    ),
    onFailure: (errorResult) => <Text color="red">Error loading courses: {Cause.pretty(errorResult.cause)}</Text>,
    onSuccess: (successResult) => {
      if (successResult.value.length === 0) {
        return <Text>No courses found.</Text>
      }

      type CourseItem = {
        label: string
        value: Course
        key: string
      }

      const courseItems: CourseItem[] = successResult.value.map((course) => ({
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
            onSelect={(item) => onSelectCourse(item.value)}
          />
        </Box>
      )
    }
  })
}
