import { readDesk } from "../../../../src/server/desk-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | null = null;
  let last = -1;

  const stream = new ReadableStream({
    start(controller) {
      const send = async () => {
        try {
          const desk = await readDesk();
          if (desk.revision === last) return;
          last = desk.revision;
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ revision: desk.revision, updatedAt: desk.updatedAt })}\n\n`));
        } catch {
          // Keep the stream open; the next tick can recover.
        }
      };
      void send();
      timer = setInterval(() => {
        void send();
      }, 250);
      const stop = () => {
        if (timer) clearInterval(timer);
        timer = null;
        try {
          controller.close();
        } catch {
          // Stream already closed.
        }
      };
      request.signal.addEventListener("abort", stop);
    },
    cancel() {
      if (timer) clearInterval(timer);
      timer = null;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      Connection: "keep-alive",
    },
  });
}
