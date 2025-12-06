import React from "react"
import { Option } from "effect"
import { useAtom, useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { Box, Text, useInput } from "ink"
import TextInput from "ink-text-input"
import {
  DEFAULT_BASE_CANVAS_URL,
  baseUrlAtom,
  clampLoginFocusAtom,
  errorAtom,
  focusIndexAtom,
  hydrateLoginConfigAtom,
  loginRowsAtom,
  loadingAtom,
  submitLoginAtom,
  tokenAtom
} from "../state/login"

interface LoginProps {
  onLogin: () => void
}

export const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [baseUrl, setBaseUrl] = useAtom(baseUrlAtom)
  const [tokenOption, setTokenOption] = useAtom(tokenAtom)
  const [focusIndex, setFocusIndex] = useAtom(focusIndexAtom)
  const [loading] = useAtom(loadingAtom)
  const [error] = useAtom(errorAtom)
  const rows = useAtomValue(loginRowsAtom)
  useAtomValue(hydrateLoginConfigAtom)
  useAtomValue(clampLoginFocusAtom)

  const baseUrlIndex = rows.findIndex(
    (row) => row.kind === "field" && row.field === "baseUrl"
  )
  const tokenIndex = rows.findIndex((row) => row.kind === "field" && row.field === "token")
  const submitIndex = rows.findIndex((row) => row.kind === "submit")
  const lastRowIndex = rows.length - 1
  const safeBaseUrlIndex = baseUrlIndex >= 0 ? baseUrlIndex : 0
  const safeTokenIndex = tokenIndex >= 0 ? tokenIndex : Math.min(1, lastRowIndex)
  const safeSubmitIndex = submitIndex >= 0 ? submitIndex : lastRowIndex
  const submitLabel =
    safeSubmitIndex >= 0 && rows[safeSubmitIndex]?.kind === "submit"
      ? rows[safeSubmitIndex].label
      : loading
        ? "Saving..."
        : "[ Submit ]"

  const submitLogin = useAtomSet(submitLoginAtom, { mode: "promise" })

  const handleSubmit = () => {
    if (loading) return


    // TODO use effect errors here ?
    submitLogin()
      .then((result) => {
        if (result) {
          onLogin()
        }
      })
      .catch((err) => {
        console.log(err)
      })
  }

  useInput((_, key) => {
    if (key.return) {
      if (focusIndex === safeSubmitIndex) {
        handleSubmit()
      } else {
        setFocusIndex(Math.min(lastRowIndex, focusIndex + 1))
      }
    }
    if (key.upArrow) {
      setFocusIndex(Math.max(0, focusIndex - 1))
    }
    if (key.downArrow) {
      setFocusIndex(Math.min(lastRowIndex, focusIndex + 1))
    }
  })

  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      padding={1}
      borderColor="cyan"
    >
      <Text bold color="cyan">
        Canvas Login
      </Text>
      <Box marginY={1} flexDirection="column">
        <Box>
          <Text color={focusIndex === safeBaseUrlIndex ? "green" : "white"}>Base URL: </Text>
          <TextInput
            value={baseUrl}
            onChange={setBaseUrl}
            focus={focusIndex === safeBaseUrlIndex}
            placeholder={DEFAULT_BASE_CANVAS_URL}
          />
        </Box>
        <Box>
          <Text color={focusIndex === safeTokenIndex ? "green" : "white"}>Token: </Text>
          <TextInput
            value={Option.match(tokenOption,
              {
                onNone: () => "",
                onSome: (token) => token
              })}
            onChange={(newToken) => setTokenOption(Option.some(newToken))}
            focus={focusIndex === safeTokenIndex}
            mask="*"
            placeholder="reads saved config token (or CANVAS_TOKEN env)"
          />
        </Box>
      </Box>

      <Box>
        <Text color={focusIndex === safeSubmitIndex ? "blue" : "grey"}>{submitLabel}</Text>
      </Box>

      {Option.isSome(error) &&
        <Box marginTop={1}>
          <Text color="red">Error: {error.value}</Text>
        </Box>
      }
    </Box>
  )
}
