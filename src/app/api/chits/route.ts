import { addChit, deleteChit, listChits, updateChit } from "../../../lib/db";
import { jsonBody, requireSession, respond } from "../../../lib/http";
import { chitInput, recordId } from "../../../lib/input";

export function GET() {
  return respond(async () => {
    await requireSession();
    return listChits();
  });
}

export function POST(request: Request) {
  return respond(async () => {
    await requireSession();
    return addChit(chitInput(await jsonBody(request)));
  }, 201);
}

export function PATCH(request: Request) {
  return respond(async () => {
    await requireSession();
    const body = await jsonBody(request);
    return updateChit(recordId(body.id), chitInput(body));
  });
}

export function DELETE(request: Request) {
  return respond(async () => {
    await requireSession();
    return deleteChit(recordId((await jsonBody(request)).id));
  });
}
