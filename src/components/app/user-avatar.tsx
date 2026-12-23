import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"

export function initials(name: string | null | undefined, email: string) {
  const source = name?.trim() || email
  const parts = source.split(/[\s@._-]+/).filter(Boolean)
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?"
}

/** Always next to the person's name, so screen readers skip it. */
export function UserAvatar({
  user,
  className,
}: {
  user: { name: string | null; email: string; avatarUrl: string | null }
  className?: string
}) {
  return (
    <Avatar aria-hidden className={cn("size-8 rounded-lg", className)}>
      {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
      <AvatarFallback className="rounded-lg text-xs font-medium">{initials(user.name, user.email)}</AvatarFallback>
    </Avatar>
  )
}
