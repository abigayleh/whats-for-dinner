import { OpenAI } from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(req) {
  try {
    // Parse the incoming request body (user preferences and task)
    const { user_data, task } = await req.json();
    console.log("Received request data:", { user_data, task });

    // Call the OpenAI API with the provided data
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        { role: 'system', content: 'You are a meal planning assistant.' },
        { role: 'user', content: JSON.stringify({ user_data, task }) }
      ],
      max_tokens: 2000,
      temperature: 0.7,
    });

    console.log("OpenAI response:", response);
    console.log(response.choices[0].message);

    // Return the result to the client
    return new Response(
      JSON.stringify({ mealPlan: response.choices[0].message.content }),
      { status: 200 }
    );
  } catch (error) {
    // Log the error details for debugging
    console.error("Error generating meal plan:", error);

    // Send a detailed response to help with debugging
    return new Response(
      JSON.stringify({
        error: 'Failed to generate meal plan',
        message: error.message,
        stack: error.stack,
      }),
      { status: 500 }
    );
  }
}
