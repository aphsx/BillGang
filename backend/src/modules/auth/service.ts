import { prisma } from "../../db";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export class AuthService {
  static async registerUser(data: {
    email: string;
    password: string;
    display_name?: string | null;
    avatar_url?: string | null;
    promptpay_number?: string | null;
  }) {
    try {
      const email = normalizeEmail(data.email);

      // Auto-set display_name from email if not provided
      const rawName = data.display_name;
      const displayName = (rawName !== null && rawName !== undefined && rawName !== "")
        ? rawName
        : email.split("@")[0];

      const user = await prisma.$transaction(async (tx) => {
        const createdUser = await tx.users.create({
          data: {
            email,
            display_name: displayName,
            avatar_url: data.avatar_url,
            promptpay_number: data.promptpay_number,
            password_hash: await Bun.password.hash(data.password),
          },
        });

        await tx.userStats.create({
          data: { user_id: createdUser.id },
        });

        return createdUser;
      });

      const { password_hash: _passwordHash, ...safeUser } = user;
      return safeUser;
    } catch (error: any) {
      if (error.code === "P2002") {
        throw new Error("Email already registered");
      }
      throw error;
    }
  }

  static async loginUser(data: {email: string, password: string}) {
    const user = await prisma.users.findUnique({
      where: { email: normalizeEmail(data.email) },
    });
    if (!user) return null;
    const valid = await Bun.password.verify(data.password, user.password_hash);
    if (!valid) return null;
    const { password_hash, ...safeUser } = user;
    return safeUser;
  }

  static async updateProfile(
    userId: string,
    data: {
      display_name?: string | null;
      avatar_url?: string | null;
      promptpay_number?: string | null;
    },
  ) {
    const { password_hash, ...user } = await prisma.users.update({
      where: { id: userId },
      data,
    });
    return user;
  }

  static async getMe(userId: string) {
    const user = await prisma.users.findUnique({
      where: {id: userId},
    });
    if (!user) return "not found";
    const { password_hash , ...safeUser } = user;
    return safeUser;;
  }
}
