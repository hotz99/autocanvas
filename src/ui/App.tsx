import React from "react"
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
      {stage === "LOGIN" && (
        <Login onLogin={() => setStage("COURSE_LIST")} />
      )}
      {stage === "COURSE_LIST" && (
        <CourseList onSelectCourse={(course) => {
          setActiveCourse(course)
          setStage("COURSE_MANAGER")
        }} />
      )}
      {stage === "COURSE_MANAGER" && activeCourse && (
        <CourseManager
          course={activeCourse}
          onBack={() => setStage("COURSE_LIST")}
        />
      )}
    </Box>
  )
}
