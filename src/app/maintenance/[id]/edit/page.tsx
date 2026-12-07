import { MaintenanceForm } from '../../_components/maintenance-form'
import { listVehiclesAction, listDriversAction, listBankAccountsAction } from '@/server/actions'
import { getMaintenanceJobAction } from '@/server/actions/maintenance'
import prisma from '@/lib/prisma'

interface EditMaintenanceJobPageProps {
  params: Promise<{ id: string }>
}

export default async function EditMaintenanceJobPage({ params }: EditMaintenanceJobPageProps) {
  const { id } = await params

  const [vehiclesResult, workshops, jobResult, driversResult, bankAccounts] = await Promise.all([
    listVehiclesAction(1, 1000, '', '', 'ACTIVE'),
    prisma.workshop.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    getMaintenanceJobAction(id),
    listDriversAction(1, 1000, '', 'ACTIVE'),
    listBankAccountsAction(),
  ])

  if (!jobResult.success || !jobResult.data) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Edit Maintenance Job</h1>
          <p className="text-muted-foreground">Update maintenance job details</p>
        </div>
        <div className="text-red-600">{jobResult.error || 'Maintenance job not found'}</div>
      </div>
    )
  }

  if (!vehiclesResult.success || !('vehicles' in vehiclesResult)) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Edit Maintenance Job</h1>
          <p className="text-muted-foreground">Update maintenance job details</p>
        </div>
        <div className="text-red-600">{vehiclesResult.error}</div>
      </div>
    )
  }

  const job = jobResult.data

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Edit Maintenance Job</h1>
        <p className="text-muted-foreground">Update maintenance job details</p>
      </div>

      <div className="max-w-4xl rounded-lg border bg-card p-6">
        <MaintenanceForm
          job={{
            id: job.id,
            jobDate: job.jobDate,
            vehicleId: job.vehicleId,
            driverId: job.driverId,
            odometerAtService: job.odometerAtService,
            jobType: job.jobType,
            workshopId: job.workshopId,
            bankAccountId: job.bankAccountId,
            partsCost: Number(job.partsCost),
            labourCost: Number(job.labourCost),
            description: job.description,
            invoiceUrl: job.invoiceUrl,
          }}
          vehicles={vehiclesResult.vehicles.map((vehicle) => ({
            id: vehicle.id,
            vehicleNo: vehicle.vehicleNo,
            makeModel: vehicle.makeModel,
          }))}
          workshops={workshops.map((workshop) => ({
            id: workshop.id,
            name: workshop.name,
          }))}
          drivers={driversResult.success && 'drivers' in driversResult
            ? driversResult.drivers.map((driver) => ({
                id: driver.id,
                fullName: driver.fullName,
                licenseNumber: driver.licenseNumber,
              }))
            : []}
          bankAccounts={Array.isArray(bankAccounts)
            ? bankAccounts.map((account) => ({
                id: account.id,
                bankName: account.bankName,
                accountNumber: account.accountNumber,
              }))
            : []}
        />
      </div>
    </div>
  )
}