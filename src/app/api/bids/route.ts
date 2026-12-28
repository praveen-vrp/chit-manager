import { addBid, deleteBid, updateBid } from "../../../lib/db";
import { jsonBody, requireSession, respond } from "../../../lib/http";
import { bidInput, recordId } from "../../../lib/input";

export function POST(request: Request) {
  return respond(async () => {
    await requireSession();
    const body = await jsonBody(request);
    return addBid(recordId(body.chit_id), bidInput(body));
  }, 201);
}

export function PATCH(request: Request) {
  return respond(async () => {
    await requireSession();
    const body = await jsonBody(request);
    return updateBid(recordId(body.id), bidInput(body));
  });
}

export function DELETE(request: Request) {
  return respond(async () => {
    await requireSession();
    return deleteBid(recordId((await jsonBody(request)).id));
  });
}
