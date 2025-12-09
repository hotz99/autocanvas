import React from "react"
import { Console, Effect, Option } from "effect"
import { Atom, useAtom, useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { Box, Text, useInput } from "ink"
import { CourseList } from "./CourseList"
import { CourseManager } from "./CourseManager"
import { Login } from "./Login"
import { activeCourseAtom, stageAtom } from "../state/App"


export const App: React.FC = () => {
  const stage = useAtomValue(stageAtom)
  const activeCourse = useAtomValue(activeCourseAtom)

  return (
    <Box flexDirection="column">
      <Box marginBottom={1}>
        <Text bold color="cyan">Canvas Course Downloader</Text>
      </Box>
      {/* TODO type `stage` with `Schema.Union` and use `Match.tag` below */}
      {stage === "LOGIN" && (
        <Login />
      )}
      {stage === "COURSE_LIST" && (
        <CourseList />
      )}
      {stage === "COURSE_MANAGER" && Option.isSome(activeCourse) && (
        <CourseManager course={activeCourse.value} />
      )}
    </Box>
  )
}
