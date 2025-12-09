import React, { useState } from "react";
import { Console, Effect, Exit, Option } from "effect";
import { Atom, useAtom, useAtomSet, useAtomValue } from "@effect-atom/atom-react";
import { Box, Text, useInput } from "ink";
import TextInput from "ink-text-input";
import {
  baseUrlAtom,
  clampLoginFocusAtom,
  errorAtom,
  focusIndexAtom,
  hydrateConfigAtom,
  loginRowsAtom,
  loadingAtom,
  submitLoginAtomFn,
  tokenAtom,
} from "../state/Login";
import { BASE_URL } from "../domain/Config";

const BASE_URL_PLACEHOLDER = BASE_URL

export const Login: React.FC = () => {

  const [baseUrl, setBaseUrl] = useAtom(baseUrlAtom);
  // reactive expression evaluated on each render; atom changes trigger re-render, keeping this value current
  const textInputUrl = Option.getOrElse(baseUrl, () => BASE_URL_PLACEHOLDER)

  const [tokenOption, setTokenOption] = useAtom(tokenAtom);
  const [focusIndex, setFocusIndex] = useAtom(focusIndexAtom);
  const [loading] = useAtom(loadingAtom);
  const [error] = useAtom(errorAtom);
  const rows = useAtomValue(loginRowsAtom);
  // no variable assignment since both below atoms return void
  useAtomValue(hydrateConfigAtom);

  useAtomValue(clampLoginFocusAtom);

  const baseUrlIndex = rows.findIndex(
    (row) => row.kind === "field" && row.field === "baseUrl"
  );
  const tokenIndex = rows.findIndex(
    (row) => row.kind === "field" && row.field === "token"
  );
  const submitIndex = rows.findIndex((row) => row.kind === "submit");
  const lastRowIndex = rows.length - 1;
  const safeBaseUrlIndex = baseUrlIndex >= 0 ? baseUrlIndex : 0;
  const safeTokenIndex =
    tokenIndex >= 0 ? tokenIndex : Math.min(1, lastRowIndex);
  const safeSubmitIndex = submitIndex >= 0 ? submitIndex : lastRowIndex;
  const submitLabel =
    safeSubmitIndex >= 0 && rows[safeSubmitIndex]?.kind === "submit"
      ? rows[safeSubmitIndex].label
      : loading
        ? "Saving..."
        : "[ Submit ]";

  const submitLogin = useAtomSet(submitLoginAtomFn);

  const handleSubmit = () => {
    if (loading) return;

    // NOTE: The atom runtime executes effectful bodies through scheduled fibers rather than inline evaluation. 
    // A fiber is created and progressed cooperatively. Invocation of the atom function enqueues that fiber
    // and returns a unit signal to the caller immediately. The fiber then advances through yielded segments, 
    // committing state transitions as those segments complete. That separation—call returns, fiber continues—defines the asynchronous boundary.

    // `submitLogin()` triggers async login flow, UI reacts via atom-state
    // it initiates an effect and returns before its work completes;
    // "async" refers to that separation between invocation time and completion time
    submitLogin()
  };

  useInput((_, key) => {
    if (key.return) {
      if (focusIndex === safeSubmitIndex) {

        handleSubmit();
      } else {
        setFocusIndex(Math.min(lastRowIndex, focusIndex + 1));
      }
    }
    if (key.upArrow) {
      setFocusIndex(Math.max(0, focusIndex - 1));
    }
    if (key.downArrow) {
      setFocusIndex(Math.min(lastRowIndex, focusIndex + 1));
    }
  });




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
          <Text color={focusIndex === safeBaseUrlIndex ? "green" : "white"}>
            {"Base URL: "}
          </Text>
          <TextInput
            value={textInputUrl}
            onChange={(newUrl) => setBaseUrl(Option.some(newUrl))}
            focus={focusIndex === safeBaseUrlIndex}
            placeholder={textInputUrl}
          />
        </Box>
        <Box>
          <Text color={focusIndex === safeTokenIndex ? "green" : "white"}>
            {"Token: "}
          </Text>
          <TextInput
            value={Option.match(tokenOption, {
              onNone: () => "",
              onSome: (token) => token,
            })}
            onChange={(newToken) => setTokenOption(Option.some(newToken))}
            focus={focusIndex === safeTokenIndex}
            mask="*"
          />
        </Box>
      </Box>

      <Box>
        <Text color={focusIndex === safeSubmitIndex ? "blue" : "grey"}>
          {submitLabel}
        </Text>
      </Box>

      {Option.isSome(error) && (
        <Box marginTop={1}>
          <Text color="red">Error: {error.value}</Text>
        </Box>
      )}
    </Box>
  );
};
