import { createResendClient } from '../../../lib/resendClient';
import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '../../../lib/firebaseAdmin';
import { escapeHtml } from '../../../lib/escapeHtml';
import { loadFamilyAccess } from '../../../lib/familyAccess';
import { forbidden, requireUser, unauthorized } from '../../../lib/requireUser';
import { isDemoEmail } from '../../../lib/demo';
import { captureError } from '../../../lib/captureError';

type ReminderPayload = {
  reminderType: 'mealPlan' | 'groceries';
  targetEmail: string;
  targetName?: string;
  requesterName: string;
  mealSelections?: string[];
  groceryListId?: string;
  groceryListName?: string;
};

const resend = createResendClient();
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://whats-for-dinnner.netlify.app';

type EmailShellOptions = {
  heading: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaLink: string;
};

const renderEmailShell = ({ heading, bodyHtml, ctaLabel, ctaLink }: EmailShellOptions) => `
  <!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
          line-height: 1.6;
          color: #3A423D;
          background-color: #FBEEE0;
          margin: 0;
          padding: 24px 0;
        }
        .container {
          max-width: 600px;
          margin: 0 auto;
          background-color: #FBEEE0;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 6px 20px rgba(18, 87, 74, 0.12);
        }
        .header {
          background: linear-gradient(120deg, #12574A 0%, #2E8B40 100%);
          padding: 28px 32px;
        }
        .header h1 {
          margin: 0;
          font-size: 22px;
          font-weight: 700;
          color: #FFFFFF;
          letter-spacing: -0.3px;
        }
        .header-subtitle {
          font-size: 13px;
          color: #B7DEC4;
          margin-top: 4px;
        }
        .content {
          padding: 30px 28px;
        }
        .card {
          background-color: #FFFFFF;
          border-radius: 16px;
          padding: 28px 26px;
          box-shadow: 0 2px 10px rgba(18, 87, 74, 0.06);
        }
        .card-title {
          margin: 0 0 8px;
          font-size: 24px;
          font-weight: 800;
          color: #12574A;
          letter-spacing: -0.4px;
        }
        .intro-text {
          font-size: 15px;
          line-height: 1.7;
          color: #55605A;
          margin: 0 0 16px;
        }
        .highlight {
          color: #2E8B40;
          font-weight: 600;
        }
        .list-panel {
          background-color: #F7F1E8;
          border-radius: 12px;
          padding: 16px 18px;
          margin: 0 0 24px;
        }
        .list-panel-title {
          font-size: 13px;
          font-weight: 700;
          color: #12574A;
          margin: 0 0 12px;
        }
        .check-list {
          list-style: none;
          padding: 0;
          margin: 0 0 24px;
        }
        .check-list li {
          padding: 5px 0 5px 26px;
          position: relative;
          font-size: 15px;
          color: #3A423D;
        }
        .check-list li:before {
          content: "✓";
          position: absolute;
          left: 0;
          color: #2E8B40;
          font-weight: bold;
        }
        .grocery-list {
          list-style: none;
          padding: 0;
          margin: 0;
        }
        .grocery-list li {
          padding: 5px 0 5px 26px;
          position: relative;
          font-size: 15px;
          color: #3A423D;
        }
        .grocery-list li.pending:before {
          content: "";
          position: absolute;
          left: 0;
          top: 8px;
          width: 13px;
          height: 13px;
          border: 2px solid #C7BCA8;
          border-radius: 4px;
        }
        .grocery-list li.done {
          color: #A79E8E;
        }
        .grocery-list li.done:before {
          content: "✓";
          position: absolute;
          left: 0;
          top: 4px;
          width: 17px;
          height: 17px;
          background: #2E8B40;
          border-radius: 4px;
          color: #FFFFFF;
          font-size: 12px;
          text-align: center;
          line-height: 17px;
        }
        .grocery-list li.done span {
          text-decoration: line-through;
        }
        .cta-wrapper {
          text-align: center;
          margin: 0;
        }
        .cta-button {
          display: inline-block;
          background: #15604A;
          color: #FFFFFF;
          padding: 13px 36px;
          text-decoration: none;
          border-radius: 40px;
          font-weight: 600;
          font-size: 15px;
        }
        .fallback-link {
          text-align: center;
          font-size: 12px;
          color: #A0937F;
          margin: 16px 0 0;
          word-break: break-all;
        }
        .signature {
          text-align: center;
          font-size: 13px;
          color: #A0937F;
          margin: 20px 0 0;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>What's for dinner? 🍽️</h1>
          <div class="header-subtitle">The family meal planner</div>
        </div>
        <div class="content">
          <div class="card">
            <h1 class="card-title">${heading}</h1>
            ${bodyHtml}
            <div class="cta-wrapper">
              <a href="${ctaLink}" class="cta-button" style="display:inline-block; background:#15604A; color:#FFFFFF; padding:13px 36px; text-decoration:none; border-radius:40px; font-weight:600; font-size:15px;">${ctaLabel}</a>
            </div>
          </div>
          <p class="fallback-link">If the button doesn't open, paste this link: ${ctaLink}</p>
          <p class="signature">— The What's for dinner? Team</p>
        </div>
      </div>
    </body>
  </html>
`;

export async function POST(request: NextRequest) {
  try {
    const caller = await requireUser(request);
    if (!caller) return unauthorized();
    // Demo account: swallow real-world side effects so a visitor can't send mail.
    if (isDemoEmail(caller.email)) return NextResponse.json({ ok: true, skipped: 'demo' }, { status: 200 });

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

    // Being signed in only proves who you are. A reminder carries list contents
    // to an address, so both the address and the list must belong to the family
    // the server says this caller is in — never one named in the request.
    const family = await loadFamilyAccess(caller);
    if (!family.emails.has(targetEmail)) return forbidden();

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
      html = renderEmailShell({
        heading: 'Meal planning reminder',
        ctaLabel: 'Open meal planner',
        ctaLink: mealPlannerLink,
        bodyHtml: `
          <p class="intro-text">Hi ${escapeHtml(targetName)},</p>
          <p class="intro-text"><span class="highlight">${escapeHtml(requesterName)}</span> would like you to plan meals for these dates:</p>
          <ul class="check-list">${mealLinesHtml}</ul>
        `,
      });
    } else {
      const groceryListId = String(body?.groceryListId || '').trim();
      const groceryListName = String(body?.groceryListName || 'Grocery list').trim();

      if (!groceryListId) {
        return NextResponse.json({ error: 'Please provide a grocery list.' }, { status: 400 });
      }

      const groceryListLink = `${APP_URL}/myGroceryLists`;
      const groceryListSnapshot = await adminDb.collection('groceryLists').doc(groceryListId).get();

      // adminDb ignores security rules, so this check is the only thing standing
      // between a guessed list id and someone else's groceries in an inbox.
      const groceryListOwner = String(groceryListSnapshot.data()?.userId || '');
      if (!groceryListSnapshot.exists || !family.userIds.includes(groceryListOwner)) {
        return forbidden();
      }

      const groceryListData = groceryListSnapshot.data() as { items?: Array<{ name?: unknown; checked?: unknown }> };
      const normalizedItems = Array.isArray(groceryListData?.items)
        ? groceryListData.items
            .map((item) => ({
              name: String(item?.name || '').trim(),
              checked: Boolean(item?.checked),
            }))
            .filter((item) => item.name.length > 0)
        : [];

      const groceryItemsHtml = normalizedItems.length
        ? normalizedItems
            .map((item) => {
              const safeName = escapeHtml(item.name);
              return item.checked
                ? `<li class="done"><span>${safeName}</span></li>`
                : `<li class="pending">${safeName}</li>`;
            })
            .join('')
        : '<li class="pending">No items were found in this list.</li>';

      subject = `${requesterName} asked for grocery pickup help`;
      html = renderEmailShell({
        heading: 'Grocery pickup reminder',
        ctaLabel: 'Open grocery list',
        ctaLink: groceryListLink,
        bodyHtml: `
          <p class="intro-text">Hi ${escapeHtml(targetName)},</p>
          <p class="intro-text"><span class="highlight">${escapeHtml(requesterName)}</span> would like you to pick up groceries. Here's the list:</p>
          <div class="list-panel">
            <div class="list-panel-title">${escapeHtml(groceryListName)}</div>
            <ul class="grocery-list">${groceryItemsHtml}</ul>
          </div>
        `,
      });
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
    captureError(error, { route: 'POST /api/emails/sendReminder' });
    return NextResponse.json({ error: 'Failed to send reminder email' }, { status: 500 });
  }
}