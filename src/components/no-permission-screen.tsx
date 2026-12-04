import { ShieldAlert } from 'lucide-react'

export function NoPermissionScreen({ module = 'Analytics' }: { module?: string }) {
  return (
    <div role="status" className="flex min-h-[280px] items-center justify-center rounded-lg border bg-card p-8 text-center">
      <div className="max-w-md">
        <ShieldAlert className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
        <h2 className="text-xl font-semibold">{module} access required</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          You don&apos;t have permission to view {module.toLowerCase()}. Contact your administrator if you need access.
        </p>
      </div>
    </div>
  )
}
