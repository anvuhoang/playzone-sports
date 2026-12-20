import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RedeemPointsDto, redeemPointsSchema } from '@playzone/shared';
import { Request } from 'express';
import { AuthenticatedUser, JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { LoyaltyService } from './loyalty.service';

@ApiTags('Loyalty (UC-07, UC-17)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('loyalty')
export class LoyaltyController {
  constructor(private readonly loyaltyService: LoyaltyService) {}

  @Get('me')
  @ApiOperation({ summary: 'UC-07: Get current membership tier, points & progress' })
  getOverview(@Req() req: Request & { user: AuthenticatedUser }) {
    return this.loyaltyService.getMembershipOverview(req.user.sub);
  }

  @Get('vouchers')
  @ApiOperation({ summary: 'UC-07: Vouchers the member can use now' })
  getWallet(@Req() req: Request & { user: AuthenticatedUser }) {
    return this.loyaltyService.getWallet(req.user.sub);
  }

  @Get('history')
  @ApiOperation({ summary: 'UC-07: Get paginated point transaction history' })
  getHistory(
    @Req() req: Request & { user: AuthenticatedUser },
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.loyaltyService.getPointHistory(
      req.user.sub,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }

  @Post('redeem')
  @ApiOperation({ summary: 'UC-07: Redeem loyalty points for a single-use RWD-XXXXXX voucher' })
  redeem(
    @Req() req: Request & { user: AuthenticatedUser },
    @Body(new ZodValidationPipe(redeemPointsSchema)) dto: RedeemPointsDto,
  ) {
    return this.loyaltyService.redeemPoints(req.user.sub, dto);
  }
}
