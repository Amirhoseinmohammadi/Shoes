import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    }
  }
  return args;
}

function normalizeIranPhone(raw) {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  const ascii = String(raw).replace(/[۰-۹٠-٩]/g, (d) => {
    const p = persian.indexOf(d);
    if (p >= 0) return String(p);
    return String(arabic.indexOf(d));
  });
  let digits = ascii.trim().replace(/[\s\-_().]/g, "");
  if (digits.startsWith("+98")) digits = "0" + digits.slice(3);
  else if (digits.startsWith("0098")) digits = "0" + digits.slice(4);
  else if (digits.startsWith("98") && digits.length === 12) digits = "0" + digits.slice(2);
  else if (digits.startsWith("9") && digits.length === 10) digits = "0" + digits;
  if (!/^09\d{9}$/.test(digits)) {
    throw new Error(`Invalid Iranian phone number: ${raw}`);
  }
  return digits;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const role = String(args.role || "ADMIN").toUpperCase();
  if (role !== "ADMIN" && role !== "CUSTOMER") {
    throw new Error("Role must be ADMIN or CUSTOMER");
  }

  let where = null;
  if (args.id) where = { id: Number(args.id) };
  else if (args.phone) where = { authPhone: normalizeIranPhone(args.phone) };
  else if (args.email) where = { authEmail: String(args.email).trim().toLowerCase() };
  else if (args.telegramId) where = { telegramId: String(args.telegramId).trim() };

  if (!where) {
    console.error(
      "Usage: node scripts/set-admin.mjs (--id <n> | --phone <09...> | --email <mail> | --telegramId <id>) [--role ADMIN|CUSTOMER]",
    );
    process.exit(1);
  }

  const user = await prisma.user.findUnique({
    where,
    select: {
      id: true,
      role: true,
      authPhone: true,
      authEmail: true,
      telegramId: true,
      firstName: true,
      lastName: true,
    },
  });

  if (!user) {
    console.error("User not found for selector:", JSON.stringify(where));
    process.exit(1);
  }

  const updated = await prisma.user.update({
    where: {
      id: user.id,
      ...(role === "ADMIN" && where.authPhone
        ? { authPhone: where.authPhone, phoneVerifiedAt: { not: null } }
        : {}),
    },
    data: {
      role,
      sessionVersion: { increment: 1 },
    },
    select: {
      id: true,
      role: true,
      authPhone: true,
      authEmail: true,
      telegramId: true,
      sessionVersion: true,
    },
  });

  console.log("Updated user role:", JSON.stringify(updated));
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
