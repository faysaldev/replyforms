"use client"

import { useQuery } from "@tanstack/react-query"
import type { Language } from "@/features/forms/types"
import { messagesOf } from "./context"

/** The built-in texts of a language, once they are downloaded. */
export const useMessages = (language: Language) => useQuery({ queryKey: ["i18n", language], queryFn: () => messagesOf(language), staleTime: Infinity }).data
