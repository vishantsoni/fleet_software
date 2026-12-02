'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Trash2 } from 'lucide-react'
import { useToast } from '@/components/ui/toast'
import { deleteDriverDocument } from '@/server/actions/compliance'

export function DeleteDriverDocumentButton({ documentId }: { documentId: string }) {
  const router = useRouter()
  const { toast } = useToast()

  const handleDelete = async () => {
    try {
      await deleteDriverDocument(documentId)
      toast({ title: 'Deleted', description: 'Document deleted.' })
      router.refresh()
    } catch {
      toast({ title: 'Error', description: 'Could not delete document.', variant: 'destructive' })
    }
  }

  return (
    <Button color="red" variant="default" size="sm" className="absolute right-4 top-4 md:static" onClick={handleDelete}>
      <Trash2 size={16} />
    </Button>
  )
}
