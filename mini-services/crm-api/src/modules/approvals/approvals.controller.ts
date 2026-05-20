import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApprovalsService } from './approvals.service';
import { ApprovalActionDto } from './dto/approval-action.dto';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('approvals')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ApprovalsController {
  constructor(private readonly approvalsService: ApprovalsService) {}

  @Get('pending')
  @Roles('Admin', 'Sales Manager', 'Finance')
  async getPendingApprovals(@Req() req: any) {
    const userRole = req.user.role;
    const result = await this.approvalsService.getPendingApprovals(userRole);
    return { data: result };
  }

  @Get('contract/:contractId')
  async getContractApprovals(@Param('contractId') contractId: string) {
    const result = await this.approvalsService.getContractApprovals(contractId);
    return { data: result };
  }

  @Post(':id/approve')
  @Roles('Admin', 'Sales Manager', 'Finance')
  @HttpCode(HttpStatus.OK)
  async approve(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: ApprovalActionDto,
  ) {
    const result = await this.approvalsService.approve(
      id,
      req.user.id,
      req.user.role,
      dto,
    );
    return { data: result };
  }

  @Post(':id/reject')
  @Roles('Admin', 'Sales Manager', 'Finance')
  @HttpCode(HttpStatus.OK)
  async reject(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: ApprovalActionDto,
  ) {
    const result = await this.approvalsService.reject(
      id,
      req.user.id,
      req.user.role,
      dto,
    );
    return { data: result };
  }

  @Post(':id/return-for-edit')
  @Roles('Admin', 'Sales Manager', 'Finance')
  @HttpCode(HttpStatus.OK)
  async returnForEdit(
    @Param('id') id: string,
    @Req() req: any,
    @Body() dto: ApprovalActionDto,
  ) {
    const result = await this.approvalsService.returnForEdit(
      id,
      req.user.id,
      req.user.role,
      dto,
    );
    return { data: result };
  }
}
