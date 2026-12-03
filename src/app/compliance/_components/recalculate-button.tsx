'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { recalculateAlerts } from '@/server/actions/compliance'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast'
import { RefreshCw } from 'lucide-react'

export function RecalculateButton() {
  const router = useRouter()
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)

  async function handleClick() {
    setIsLoading(true)
    try {
      const result = await recalculateAlerts()
      toast({
        title: 'Alerts recalculated',
        description: `${result.updated} document${result.updated === 1 ? '' : 's'} refreshed.`,
      })
      router.refresh()
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to recalculate alerts',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Button type="button" variant="outline" onClick={handleClick} disabled={isLoading}>
      <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
      {isLoading ? 'Recalculating...' : 'Recalculate Alerts'}
    </Button>
  )
}