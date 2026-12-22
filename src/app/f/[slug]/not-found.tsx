import { Logo } from "@/components/app/logo"
export default function FormNotFound() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-2 p-6 text-center">
      <Logo className="mb-4" />
      <h1 className="text-xl font-semibold">This form doesn&apos;t exist</h1>
      <p className="text-sm text-muted-foreground">Check the link, or ask the person who shared it.</p>
    </div>
  )
}
