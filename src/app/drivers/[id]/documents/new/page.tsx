import { DriverDocumentForm } from '@/app/drivers/_components/driver-document-form'

interface NewDriverDocumentPageProps {
  params: Promise<{ id: string }>
}

export default async function NewDriverDocumentPage({ params }: NewDriverDocumentPageProps) {
  const { id } = await params
  return <DriverDocumentForm driverId={id} />
}
