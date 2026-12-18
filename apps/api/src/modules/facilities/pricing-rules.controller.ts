import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreatePricingRuleDto,
  createPricingRuleSchema,
  ListPricingRulesQueryDto,
  listPricingRulesQuerySchema,
  UpdatePricingRuleDto,
  updatePricingRuleSchema,
  UserRole,
} from '@playzone/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { PricingRulesService } from './pricing-rules.service';

@ApiTags('Pricing Rules (UC-16)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('facilities/pricing-rules')
export class PricingRulesController {
  constructor(private readonly pricingRulesService: PricingRulesService) {}

  @Get()
  @ApiOperation({ summary: 'UC-16: List pricing rules (optionally filtered by sport)' })
  listRules(
    @Query(new ZodValidationPipe(listPricingRulesQuerySchema)) query: ListPricingRulesQueryDto,
  ) {
    return this.pricingRulesService.listRules(query);
  }

  @Post()
  @ApiOperation({ summary: 'UC-16: Create a new pricing rule' })
  createRule(@Body(new ZodValidationPipe(createPricingRuleSchema)) dto: CreatePricingRuleDto) {
    return this.pricingRulesService.createRule(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'UC-16: Update an existing pricing rule' })
  updateRule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updatePricingRuleSchema)) dto: UpdatePricingRuleDto,
  ) {
    return this.pricingRulesService.updateRule(id, dto);
  }

  @Patch(':id/disable')
  @ApiOperation({ summary: 'UC-16: Disable a pricing rule without affecting existing bookings' })
  disableRule(@Param('id', ParseUUIDPipe) id: string) {
    return this.pricingRulesService.disableRule(id);
  }
}
