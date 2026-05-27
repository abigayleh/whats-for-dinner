import { Resend } from 'resend';
import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '../../lib/firebaseAdmin';

type ReminderPayload = {
  reminderType: 'mealPlan' | 'groceries';
  targetEmail: string;
  targetName?: string;
  requesterName: string;
  mealSelections?: string[];
  groceryListId?: string;
  groceryListName?: string;
};

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://whats-for-dinnner.netlify.app';

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

export async function POST(request: NextRequest) {
  try {
    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json({ error: 'Email service is not configured' }, { status: 500 });
    }

    const body = (await request.json()) as Partial<ReminderPayload>;

    const reminderType = body?.reminderType === 'groceries' ? 'groceries' : 'mealPlan';
    const targetEmail = String(body?.targetEmail || '').trim().toLowerCase();
    const targetName = String(body?.targetName || 'Family member').trim();
    const requesterName = String(body?.requesterName || 'A family member').trim();

    if (!targetEmail || !requesterName) {
      return NextResponse.json({ error: 'Missing required fields for reminder.' }, { status: 400 });
    }

    let subject = '';
    let html = '';

    if (reminderType === 'mealPlan') {
      const mealSelections = Array.isArray(body?.mealSelections)
        ? body.mealSelections
            .map((line) => String(line || '').trim())
            .filter((line) => line.length > 0)
        : [];

      if (mealSelections.length === 0) {
        return NextResponse.json({ error: 'Please provide at least one meal selection.' }, { status: 400 });
      }

      const mealPlannerLink = `${APP_URL}/mealPlanner`;
      const mealLinesHtml = mealSelections.map((line) => `<li>${escapeHtml(line)}</li>`).join('');

      subject = `${requesterName} asked for meal planning help`;
      html = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #22302a; line-height: 1.6;">
          <h2 style="margin-bottom: 10px;">Meal Planning Reminder</h2>
          <p style="margin: 0 0 12px;">Hi ${escapeHtml(targetName)},</p>
          <p style="margin: 0 0 12px;"><strong>${escapeHtml(requesterName)}</strong> wants you to plan meals for these dates! Check it out here:</p>
          <ul style="margin: 0 0 16px 18px; padding: 0;">${mealLinesHtml}</ul>
          <p style="margin: 0 0 10px;"><a href="${mealPlannerLink}" style="color: #0f766e; font-weight: 700;">Open Meal Planner</a></p>
          <p style="margin: 0; color: #5e6a63; font-size: 13px;">If the button does not open, copy and paste this link: ${mealPlannerLink}</p>
        </div>
      `;
    } else {
      const groceryListId = String(body?.groceryListId || '').trim();
      const groceryListName = String(body?.groceryListName || 'Grocery list').trim();

      if (!groceryListId) {
        return NextResponse.json({ error: 'Please provide a grocery list.' }, { status: 400 });
      }

      const groceryListLink = `${APP_URL}/myGroceryLists/${groceryListId}`;
      const groceryListSnapshot = await adminDb.collection('groceryLists').doc(groceryListId).get();

      let groceryItemsHtml = '<li>No items were found in this list.</li>';
      if (groceryListSnapshot.exists) {
        const groceryListData = groceryListSnapshot.data() as { items?: Array<{ name?: unknown; checked?: unknown }> };
        const normalizedItems = Array.isArray(groceryListData?.items)
          ? groceryListData.items
              .map((item) => ({
                name: String(item?.name || '').trim(),
                checked: Boolean(item?.checked),
              }))
              .filter((item) => item.name.length > 0)
          : [];

        if (normalizedItems.length > 0) {
          groceryItemsHtml = normalizedItems
            .map((item) => {
              const safeName = escapeHtml(item.name);
              return item.checked
                ? `<li><span style="color: #6b7280; text-decoration: line-through;">${safeName}</span></li>`
                : `<li>${safeName}</li>`;
            })
            .join('');
        }
      }

      subject = `${requesterName} asked for grocery pickup help`;
      html = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #22302a; line-height: 1.6;">
          <h2 style="margin-bottom: 10px;">Grocery Pickup Reminder</h2>
          <p style="margin: 0 0 12px;">Hi ${escapeHtml(targetName)},</p>
          <p style="margin: 0 0 12px;"><strong>${escapeHtml(requesterName)}</strong> wants you to pick up groceries! Here's the grocery list. You can also view it in app:</p>
          <p style="margin: 0 0 12px;"><strong>${escapeHtml(groceryListName)}</strong></p>
          <ul style="margin: 0 0 16px 18px; padding: 0;">${groceryItemsHtml}</ul>
          <p style="margin: 0 0 10px;"><a href="${groceryListLink}" style="color: #0f766e; font-weight: 700;">Open Grocery List</a></p>
          <p style="margin: 0; color: #5e6a63; font-size: 13px;">If the button does not open, copy and paste this link: ${groceryListLink}</p>
        </div>
      `;
    }

    const result = await resend.emails.send({
      from: FROM_EMAIL,
      to: targetEmail,
      subject,
      html,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error.message || 'Failed to send reminder email' }, { status: 500 });
    }

    return NextResponse.json({ success: true, id: result.data?.id });
  } catch (error) {
    console.error('Reminder email error:', error);
    return NextResponse.json({ error: 'Failed to send reminder email' }, { status: 500 });
  }
}
