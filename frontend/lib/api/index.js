import { mockAdapter } from "@/lib/mock/adapter";
import { httpAdapter } from "@/lib/api/http";

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK !== "0";

function adapter() {
  if (USE_MOCK) return mockAdapter;
  return httpAdapter;
}

/**
 * Predict waste and savings for a planned batch.
 * @param {{ expectedKg: number, plannedKg: number, costPerKg?: number }} input
 * @returns {Promise<{ expectedKg: number, plannedKg: number, predictedWasteKg: number, estimatedSavingsInr: number, recommendedBatchKg: number, status: 'overcooking'|'shortage'|'balanced', isEstimate: boolean, ruleLabel: string }>}
 */
export function predictWaste(input) {
  return adapter().predictWaste(input);
}

/**
 * Compute exact grocery list and hydration volume from a dish and headcount.
 * @param {{ dish: object, headcount: number }} input
 * @returns {Promise<{ ingredients: Array<{ ingredient: string, category: string, gramsPerPerson: number, totalKg: number, prepNote: string, checkQuantity: boolean }>, rawTotalKg: number, hydrationLiters: number }>}
 */
export function getGroceryList(input) {
  return adapter().getGroceryList(input);
}

/**
 * Create a surplus food donation offer and return nearby receivers.
 * @param {{ dishName: string, surplusKg: number, gramsPerMeal: number, cookedAt: string, temperatureC: number, imageCheckStatus: string }} input
 * @returns {Promise<{ donation: object, nearbyReceivers: Array<object> }>}
 */
export function createDonation(input) {
  return adapter().createDonation(input);
}

/**
 * List surplus food donation offers.
 * @returns {Promise<Array<object>>}
 */
export function listDonations() {
  return adapter().listDonations();
}

/**
 * Accept an available donation (first-to-accept wins).
 * @param {{ donationId: string, receiver: object }} input
 * @returns {Promise<{ ok: boolean, taken: boolean, donation: object }>}
 */
export function acceptDonation(input) {
  return adapter().acceptDonation(input);
}

/**
 * Verify handover OTP entered by the provider.
 * @param {{ donationId: string, enteredOtp: string }} input
 * @returns {Promise<{ ok: boolean, donation?: object, message?: string }>}
 */
export function verifyHandover(input) {
  return adapter().verifyHandover(input);
}

/**
 * Get the current authenticated organisation profile.
 * @returns {Promise<object|null>}
 */
export function getProfile(role) {
  return adapter().getProfile(role);
}

/**
 * Update organisation profile details.
 * @param {object} patch
 * @param {'provider'|'receiver'} [role]
 * @returns {Promise<object>}
 */
export function updateProfile(patch, role) {
  return adapter().updateProfile(patch, role);
}

/**
 * Register a new food provider organisation.
 * @param {object} data
 * @returns {Promise<object>}
 */
export function registerProvider(data) {
  return adapter().registerProvider(data);
}

/**
 * Register a new food receiver organisation (starts in Pending verification).
 * @param {object} data
 * @returns {Promise<object>}
 */
export function registerReceiver(data) {
  return adapter().registerReceiver(data);
}

/**
 * Log in to provider or receiver portal.
 * @param {{ identifier: string, password: string, role: 'provider'|'receiver' }} input
 * @returns {Promise<object>}
 */
export function login(input) {
  return adapter().login(input);
}

/**
 * Sign out current session.
 * @returns {Promise<{ ok: boolean }>}
 */
export function logout(role) {
  return adapter().logout(role);
}
