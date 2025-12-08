import { Atom, useAtomSet } from "@effect-atom/atom-react"
import { Console, Effect, Exit } from "effect"
import { Box, Text, useInput } from "ink"
import { useState } from "react"

function LogComponent() {
  // To call the `Atom.fn`, we need to use the `useAtomSet` hook
  const logNumber = useAtomSet(logAtom)

  useInput((input) => {
    if (input === "l") {
      logNumber(42)
    }
  })

  return <Text>Press 'l' to log 42</Text>
}

// You can also use it with `Atom.runtime`
class Users extends Effect.Service<Users>()("app/Users", {
  effect: Effect.gen(function* () {
    const create = (name: string) => Effect.succeed({ id: 1, name })

    return { create } as const
  }),
}) { }

export const runtimeAtom = Atom.runtime(Users.Default)

export const logAtom = runtimeAtom.fn(
  Effect.fnUntraced(function* (arg: number) {
    yield* Console.log("got arg", arg)
  }),
)


// Here we are using `runtimeAtom.fn` to create a function from the `Users.create`
// method.
export const createUserAtom = runtimeAtom.fn(
  Effect.fnUntraced(function* (name: string) {
    const users = yield* Users
    yield* Console.log("LOG: ", users)
    return yield* users.create(name)
  }),
)

function CreateUserComponent() {
  // If your function returns a `Result`, you can use the useAtomSet hook with `mode: "promiseExit"`
  const createUser = useAtomSet(createUserAtom, { mode: "promiseExit" })
  const [lastCreated, setLastCreated] = useState<string | null>(null)


  useInput((input) => {
    if (input === "c") {
      createUser("John").then(exit => {
        if (Exit.isSuccess(exit)) {
          setLastCreated(JSON.stringify(exit.value))
        }
      })
    }
  })


  return (
    <Box flexDirection="column">
      <Text>Press 'c' to create user</Text>
      {lastCreated && <Text color="green">Last created: {lastCreated}</Text>}
    </Box>
  )
}

export const AtomTest: React.FC = () => {
  return (
    <Box flexDirection="column" borderStyle="round" borderColor="green" padding={1}>
      <Text bold underline>Atom Test Components:</Text>
      <Box marginY={1}>
        <LogComponent />
      </Box>
      <Box marginY={1}>
        <CreateUserComponent />
      </Box>
    </Box>
  )
}
