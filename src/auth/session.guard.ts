import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { fromNodeHeaders } from "better-auth/node";
import { Request } from "express";
import { auth } from "./session";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const req=context.switchToHttp().getRequest<Request>();
    if(!["GET","HEAD","OPTIONS"].includes(req.method) && req.get("x-staypak-client") !== "1") throw new ForbiddenException("Missing client header");
    const session=await auth.api.getSession({headers:fromNodeHeaders(req.headers)});
    if(!session) throw new UnauthorizedException();
    const user=await this.prisma.user.findUnique({where:{id:session.user.id},select:{id:true,email:true,role:true}});
    if(!user) throw new UnauthorizedException();
    Object.assign(req,{user:{...user,sub:user.id}});
    return true;
  }
}
