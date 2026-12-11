export * from "./schema.js";

import type {
  auditLog,
  certificates,
  destinations,
  deviceDeclarations,
  devices,
  events,
  inspectionPhotos,
  inspections,
  leads,
  lots,
  memberships,
  organizations,
  pricingConfigs,
  proposals,
  quotes,
  settlements,
  users,
} from "./schema.js";

export type Organization = typeof organizations.$inferSelect;
export type User = typeof users.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type Lot = typeof lots.$inferSelect;
export type Device = typeof devices.$inferSelect;
export type DeviceDeclaration = typeof deviceDeclarations.$inferSelect;
export type Inspection = typeof inspections.$inferSelect;
export type InspectionPhoto = typeof inspectionPhotos.$inferSelect;
export type Quote = typeof quotes.$inferSelect;
export type Proposal = typeof proposals.$inferSelect;
export type Settlement = typeof settlements.$inferSelect;
export type Certificate = typeof certificates.$inferSelect;
export type Destination = typeof destinations.$inferSelect;
export type DomainEvent = typeof events.$inferSelect;
export type AuditLogEntry = typeof auditLog.$inferSelect;
export type Lead = typeof leads.$inferSelect;
export type PricingConfig = typeof pricingConfigs.$inferSelect;
