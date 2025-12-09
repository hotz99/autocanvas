   application start
         ↓
     hydrateConfigAtom executes
         ↓
     configService.load()
         ↓ success -------------------------------- failure (file missing or malformed) ↓
      decodeConfig succeeds                         decodeConfig fails
      produce Config { baseUrl: string,             no domain config available
                       token: string }              enter provisioning branch
      hydrate atoms with Option.some(values)        atoms remain Option.none()
      tokenStore.setToken(Option.some(token))       tokenStore remains empty
      UI shows loaded values                         UI shows empty inputs (with defaults)

    submitLogin flow (both first-run and subsequent)
        submitLoginAtomFn invoked
            ↓
            Atom.set(loadingAtom, true)
            Atom.set(errorAtom, Option.none())
            ↓
            read atoms (baseUrl, token) — Option<string> values
            Option.getOrElse to extract or use defaults
            construct Config object directly
            ↓
            decodeConfig validates structure
            ↓ validation success -------------------- validation failure ↓
            check if config file exists              Atom.set(errorAtom, Option.some(error))
            ↓                                        Atom.set(loadingAtom, false)
            file missing → configService.create()    UI shows error message
            file exists → configService.persist()
            ↓
            tokenStore.setToken(Option.some(token))
            Atom.set(stageAtom, "COURSE_LIST")
            Atom.set(loadingAtom, false)
            UI transitions to course list

    subsequent runs
        configService.load() returns valid Config
        decodeConfig validates structure
        atoms hydrated with Option.some() values
        tokenStore synchronized with config token
        submitLogin becomes idempotent: update credentials + persist

    error state
        load succeeds but file contains unexpected shape (e.g. corrupted)
            ↓
            decodeConfig throws
            atoms remain Option.none()
            system forced back through first-run provisioning
            (no explicit delete/recreate - atoms stay empty so user re-enters data)
        
        validation error during submitLogin
            ↓
            error caught and formatted
            Atom.set(errorAtom, Option.some(errorMessage))
            UI displays error in red text
            user can correct input and retry

    invariants enforced throughout
        domain Config schema enforces concrete string fields (baseUrl, token)
        atoms store Option<string> to distinguish absent vs present state
        storage layer contains JSON-compatible primitives only
        absence or corruption is always represented as decoder failure
        tokenStore stays synchronized with persisted config token
