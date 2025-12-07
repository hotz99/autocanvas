import React from "react"
import { Option } from "effect"
import { useAtom } from "@effect-atom/atom-react"
import { Box, Text } from "ink"
import { CourseList } from "./CourseList"
import { CourseManager } from "./CourseManager"
import { Login } from "./Login"
import { activeCourseAtom, stageAtom } from "../state/app"

export const App: React.FC = () => {
  const [stage, setStage] = useAtom(stageAtom)
  const [activeCourse, setActiveCourse] = useAtom(activeCourseAtom)

  return (
    <Box flexDirection="column">
      <Box marginBottom={1}>
        <Text bold color="cyan">Canvas Course Downloader</Text>
      </Box>
      {/* TODO type `stage` with `Schema.Union` and use `Match.tag` below */}
      {stage === "LOGIN" && (
        <Login onLogin={() => setStage("COURSE_LIST")} />
      )}
      {stage === "COURSE_LIST" && (
        <CourseList onSelectCourse={(course) => {
          setActiveCourse(Option.some(course))
          setStage("COURSE_MANAGER")
        }} />
      )}
      {stage === "COURSE_MANAGER" && Option.isSome(activeCourse) && (
        <CourseManager
          course={activeCourse.value}
          onBack={() => setStage("COURSE_LIST")}
        />
      )}
    </Box>
  )
}
