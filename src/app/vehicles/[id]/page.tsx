import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { getVehicleAction } from '@/server/actions/vehicles'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { WhatsAppDocumentShare } from '@/app/_components/whatsapp-document-share'
import { DeleteVehicleDocumentButton } from '@/app/vehicles/_components/delete-vehicle-document-button'
import { formatCurrency, formatDate, formatNumber } from '@/server/utils/formatters'

interface VehicleDetailPageProps {
  params: Promise<{ id: string }>
}

async function VehicleDetail({ id }: { id: string }) {
  const result = await getVehicleAction(id)

  if (!result.success || !result.data) {
    notFound()
  }

  const vehicle = result.data

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/vehicles">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{vehicle.vehicleNo}</h1>
          <p className="text-muted-foreground">{vehicle.makeModel}</p>
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="trips">Trips ({vehicle.trips?.length || 0})</TabsTrigger>
          <TabsTrigger value="fuel">Fuel ({vehicle.fuelEntries?.length || 0})</TabsTrigger>
          <TabsTrigger value="maintenance">Maintenance ({vehicle.maintenanceJobs?.length || 0})</TabsTrigger>
          <TabsTrigger value="tyres">Tyres ({vehicle.tyres?.length || 0})</TabsTrigger>
          <TabsTrigger value="batteries">Batteries ({vehicle.batteries?.length || 0})</TabsTrigger>
          <TabsTrigger value="documents">Documents ({vehicle.vehicleDocuments?.length || 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Vehicle Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Vehicle Number</p>
                  <p className="text-lg font-semibold">{vehicle.vehicleNo}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Make/Model</p>
                  <p className="text-lg font-semibold">{vehicle.makeModel}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Year</p>
                  <p className="text-lg font-semibold">{vehicle.year}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Capacity</p>
                  <p className="text-lg font-semibold">{vehicle.capacityTonnage} t</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Owner Type</p>
                  <Badge variant="outline">{vehicle.ownerType}</Badge>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Status</p>
                  <Badge variant={vehicle.status === 'ACTIVE' ? 'default' : 'secondary'}>
                    {vehicle.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Current Odometer</p>
                  <p className="text-lg font-semibold">{vehicle.currentOdometer} km</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Registration Date</p>
                  <p className="text-lg font-semibold">
                    {new Date(vehicle.registrationDate).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Engine Ref</p>
                  <p className="text-lg font-semibold">{vehicle.engineRef || '-'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Chassis Ref</p>
                  <p className="text-lg font-semibold">{vehicle.chassisRef || '-'}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trips">
          <Card>
            <CardHeader>
              <CardTitle>Recent Trips</CardTitle>
            </CardHeader>
            <CardContent>
              {vehicle.trips && vehicle.trips.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="min-w-[1800px] w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50 text-left">
                        <th className="p-3 font-medium">Type</th>
                        <th className="p-3 font-medium">Date</th>
                        <th className="p-3 font-medium">Driver</th>
                        <th className="p-3 font-medium">Party Name</th>
                        <th className="p-3 font-medium">Docket No</th>
                        <th className="p-3 font-medium">Assigned By</th>
                        <th className="p-3 font-medium">POD Status</th>
                        <th className="p-3 font-medium">Origin</th>
                        <th className="p-3 font-medium">Destination</th>
                        <th className="p-3 text-right font-medium">KM</th>
                        <th className="p-3 text-right font-medium">Freight Amount</th>
                        <th className="p-3 text-right font-medium">Revenue</th>
                        <th className="p-3 text-right font-medium">Advance</th>
                        <th className="p-3 text-right font-medium">Commission Deduct</th>
                        <th className="p-3 text-right font-medium">Balance</th>
                        <th className="p-3 font-medium">Received In</th>
                        <th className="p-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vehicle.trips.map((trip) => (
                        <tr key={trip.id} className="border-b last:border-0">
                          <td className="p-3">{trip.tripType.replace(/_/g, ' ')}</td>
                          <td className="p-3">{formatDate(trip.tripDate)}</td>
                          <td className="p-3">{trip.driver?.fullName || '-'}</td>
                          <td className="p-3">{trip.partyName || trip.customer?.name || '-'}</td>
                          <td className="p-3">{trip.socketNo || '-'}</td>
                          <td className="p-3">{trip.assignedBy || '-'}</td>
                          <td className="p-3">
                            <Badge
                              variant={
                                trip.podStatus === 'RECEIVED'
                                  ? 'success'
                                  : trip.podStatus === 'SENT'
                                    ? 'secondary'
                                    : 'warning'
                              }
                            >
                              {(trip.podStatus || 'PENDING').replace(/_/g, ' ')}
                            </Badge>
                          </td>
                          <td className="p-3">
                            <Link href={`/trips/${trip.id}`} className="text-primary hover:underline">
                              {trip.origin}
                            </Link>
                          </td>
                          <td className="p-3">{trip.destination}</td>
                          <td className="p-3 text-right">{formatNumber(trip.totalKm, 1)}</td>
                          <td className="p-3 text-right">{formatCurrency(trip.freightAmount)}</td>
                          <td className="p-3 text-right">{formatCurrency(trip.revenue)}</td>
                          <td className="p-3 text-right">{formatCurrency(trip.advance || 0)}</td>
                          <td className="p-3 text-right">{formatCurrency(trip.commissionDeduct || 0)}</td>
                          <td className="p-3 text-right">
                            {formatCurrency(trip.revenue - (trip.advance || 0) - (trip.commissionDeduct || 0))}
                          </td>
                          <td className="p-3">
                            {trip.bankAccount
                              ? `${trip.bankAccount.bankName} - ${trip.bankAccount.accountNumber}`
                              : '-'}
                          </td>
                          <td className="p-3">
                            <Badge
                              variant={
                                trip.status === 'COMPLETED'
                                  ? 'success'
                                  : trip.status === 'CANCELLED'
                                    ? 'destructive'
                                    : trip.status === 'IN_PROGRESS'
                                      ? 'secondary'
                                      : 'warning'
                              }
                            >
                              {trip.status.replace(/_/g, ' ')}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted-foreground">No trips found.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fuel">
          <Card>
            <CardHeader>
              <CardTitle>Fuel Entries</CardTitle>
            </CardHeader>
            <CardContent>
              {vehicle.fuelEntries && vehicle.fuelEntries.length > 0 ? (
                <div className="space-y-2">
                  {vehicle.fuelEntries.map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between p-3 border rounded">
                      <div>
                        <p className="font-medium">{entry.driver?.fullName || entry.fuelType}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(entry.entryDate).toLocaleDateString()} - {entry.fuelType}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{entry.litres} L @ ₹{entry.ratePerLitre}</p>
                        <p className="text-sm text-muted-foreground">₹{entry.totalAmount}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No fuel entries found.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="maintenance">
          <Card>
            <CardHeader>
              <CardTitle>Maintenance Jobs</CardTitle>
            </CardHeader>
            <CardContent>
              {vehicle.maintenanceJobs && vehicle.maintenanceJobs.length > 0 ? (
                <div className="space-y-2">
                  {vehicle.maintenanceJobs.map((job) => (
                    <div key={job.id} className="flex items-center justify-between p-3 border rounded">
                      <div>
                        <p className="font-medium">{job.jobType}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(job.jobDate).toLocaleDateString()} - {job.description || '-'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">₹{job.totalCost}</p>
                        <p className="text-sm text-muted-foreground">@ {job.odometerAtService} km</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No maintenance jobs found.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tyres">
          <Card>
            <CardHeader>
              <CardTitle>Tyres</CardTitle>
            </CardHeader>
            <CardContent>
              {vehicle.tyres && vehicle.tyres.length > 0 ? (
                <div className="space-y-2">
                  {vehicle.tyres.map((tyre) => (
                    <div key={tyre.id} className="flex items-center justify-between p-3 border rounded">
                      <div>
                        <p className="font-medium">{tyre.brand} - {tyre.size}</p>
                        <p className="text-sm text-muted-foreground">
                          {tyre.axlePosition} - {new Date(tyre.purchaseDate).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">₹{tyre.purchaseCost}</p>
                        <p className="text-sm text-muted-foreground">
                          {tyre.status} - Fitted at {tyre.fittedOdometer} km
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No tyres found.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="batteries">
          <Card>
            <CardHeader>
              <CardTitle>Battery List</CardTitle>
            </CardHeader>
            <CardContent>
              {vehicle.batteries?.length ? (
                <div className="overflow-x-auto">
                  <table className="min-w-[1400px] w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50 text-left">
                        <th className="p-3 font-medium">Driver</th>
                        <th className="p-3 font-medium">Brand</th>
                        <th className="p-3 font-medium">Vendor</th>
                        <th className="p-3 font-medium">Battery Type</th>
                        <th className="p-3 font-medium">Model</th>
                        <th className="p-3 font-medium">Serial</th>
                        <th className="p-3 font-medium">Purchase Date</th>
                        <th className="p-3 text-right font-medium">Cost</th>
                        <th className="p-3 text-right font-medium">Warranty (mo)</th>
                        <th className="p-3 text-right font-medium">Fitted Odometer</th>
                        <th className="p-3 text-right font-medium">Removal Odometer</th>
                        <th className="p-3 font-medium">Status</th>
                        <th className="p-3 font-medium">Bill</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vehicle.batteries.map((battery) => (
                        <tr key={battery.id} className="border-b last:border-0">
                          <td className="p-3">{battery.driver?.fullName || '—'}</td>
                          <td className="p-3">{battery.brand}</td>
                          <td className="p-3">{battery.vendorName || '—'}</td>
                          <td className="p-3">{battery.batteryType || '—'}</td>
                          <td className="p-3">{battery.model || '—'}</td>
                          <td className="p-3">{battery.serialNumber || '—'}</td>
                          <td className="p-3">{formatDate(battery.purchaseDate)}</td>
                          <td className="p-3 text-right">{formatCurrency(battery.purchaseCost)}</td>
                          <td className="p-3 text-right">{battery.warrantyMonths}</td>
                          <td className="p-3 text-right">{battery.fittedOdometer}</td>
                          <td className="p-3 text-right">{battery.removalOdometer ?? '—'}</td>
                          <td className="p-3">{battery.status}</td>
                          <td className="p-3">
                            {battery.billUrl ? (
                              <a href={battery.billUrl} target="_blank" rel="noreferrer" className="underline">
                                View bill
                              </a>
                            ) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted-foreground">No batteries found for this vehicle.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle>Vehicle Documents</CardTitle>
              <Button asChild size="sm">
                <Link href={`/vehicles/${vehicle.id}/documents/new`}>Add Document</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {vehicle.vehicleDocuments?.length ? (
                <div className="space-y-3">
                  {vehicle.vehicleDocuments.map((document) => (
                    <div
                      key={document.id}
                      className="relative flex flex-col gap-3 rounded-lg border p-4 pt-16 md:flex-row md:items-center md:justify-between md:pb-4 md:pr-36 md:pt-4"
                    >
                      <div className="space-y-1">
                        <p className="font-medium">
                          {document.customType || document.documentType.replace(/_/g, ' ')}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {document.documentNumber ? `No: ${document.documentNumber}` : 'No document number'}
                        </p>
                        {document.fileUrl && (
                          <a
                            href={document.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sm text-primary underline"
                          >
                            View document
                          </a>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-4 text-sm">
                        <p>
                          <span className="text-muted-foreground">Issued: </span>
                          {new Date(document.issueDate).toLocaleDateString('en-IN')}
                        </p>
                        <p>
                          <span className="text-muted-foreground">Expires: </span>
                          {new Date(document.expiryDate).toLocaleDateString('en-IN')}
                        </p>
                        <Badge
                          variant={
                            document.alertStatus === 'RED'
                              ? 'danger'
                              : document.alertStatus === 'AMBER'
                                ? 'warning'
                                : 'success'
                          }
                        >
                          {document.alertStatus === 'RED'
                            ? 'Expired'
                            : document.alertStatus === 'AMBER'
                              ? 'Expiring Soon'
                              : 'Valid'}
                        </Badge>
                      </div>
                      {document.fileUrl && (
                        <WhatsAppDocumentShare
                          fileUrl={document.fileUrl}
                          documentName={`${vehicle.vehicleNo} - ${document.customType || document.documentType.replace(/_/g, ' ')}`}
                        />
                      )}
                      <DeleteVehicleDocumentButton documentId={document.id} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center">
                  <p className="text-muted-foreground">No vehicle documents added yet.</p>
                  <Button asChild className="mt-4" variant="outline">
                    <Link href={`/vehicles/${vehicle.id}/documents/new`}>Add Document</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default async function VehicleDetailPage({ params }: VehicleDetailPageProps) {
  const { id } = await params

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <VehicleDetail id={id} />
    </Suspense>
  )
}
