import { Global, Module } from "@nestjs/common";
import { SessionGuard } from "./session.guard";
import { PrismaModule } from "../prisma/prisma.module";
@Global()
@Module({imports:[PrismaModule],providers:[SessionGuard],exports:[SessionGuard]})
export class AuthModule {}
