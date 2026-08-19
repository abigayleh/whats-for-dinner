import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';

import { fetchFamilyDocs, loadFamilyAccess } from '../../lib/familyAccess';
import { adminDb } from '../../lib/firebaseAdmin';
import { forbidden, requireUser, unauthorized } from '../../lib/requireUser';
import { captureError } from '../../lib/captureError';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const { userIds } = await loadFamilyAccess(caller);
    const plans = await fetchFamilyDocs('mealPlans', userIds);

    return NextResponse.json({ plans }, { status: 200 });
  } catch (error) {
    console.error('Error fetching meal plans:', error);
    captureError(error, { route: 'GET /api/mealPlans' });
    return NextResponse.json({ error: 'Failed to fetch meal plans.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const body = await request.json();
    const { recipeId, isMyRecipe, servings, date, type } = body || {};

    const normalizedRecipeId = String(recipeId || '').trim();
    const normalizedDate = String(date || '').trim();
    const normalizedType = String(type || '').trim().toLowerCase();
    const validTypes = new Set(['breakfast', 'lunch', 'dinner', 'snack']);

    if (!normalizedRecipeId || !normalizedDate || !validTypes.has(normalizedType)) {
      return NextResponse.json({ error: 'Invalid meal plan payload.' }, { status: 400 });
    }

    const parsedServings = Number.parseInt(String(servings), 10);

    const payload = {
      userId: caller.uid,
      recipeId: normalizedRecipeId,
      isMyRecipe: Boolean(isMyRecipe),
      servings: Number.isFinite(parsedServings) ? Math.max(1, parsedServings) : 2,
      date: normalizedDate,
      type: normalizedType,
      createdAt: FieldValue.serverTimestamp(),
    };

    const docRef = await adminDb.collection('mealPlans').add(payload);

    return NextResponse.json({ id: docRef.id, ...payload }, { status: 201 });
  } catch (error) {
    console.error('Error creating meal plan:', error);
    captureError(error, { route: 'POST /api/mealPlans' });
    return NextResponse.json({ error: 'Failed to create meal plan.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const caller = await requireUser(request);
  if (!caller) return unauthorized();

  try {
    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get('id') || '').trim();

    if (!id) {
      return NextResponse.json({ error: 'Missing meal plan id.' }, { status: 400 });
    }

    const docRef = adminDb.collection('mealPlans').doc(id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      return NextResponse.json({ error: 'Meal plan not found.' }, { status: 404 });
    }

    const { userIds } = await loadFamilyAccess(caller);
    if (!userIds.includes(String(snapshot.data()?.userId || ''))) return forbidden();

    await docRef.delete();
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error deleting meal plan:', error);
    captureError(error, { route: 'DELETE /api/mealPlans' });
    return NextResponse.json({ error: 'Failed to delete meal plan.' }, { status: 500 });
  }
}
