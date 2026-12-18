import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  CreateTournamentDto,
  createTournamentSchema,
  MatchDayQueryDto,
  matchDayQuerySchema,
  RegisterTournamentDto,
  registerTournamentSchema,
  UserRole,
} from '@playzone/shared';
import { Request } from 'express';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser, JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { TournamentsService } from './tournaments.service';

@ApiTags('Tournaments (UC-08, UC-13, UC-18)')
@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Get()
  @ApiOperation({ summary: 'UC-08: List tournaments open for registration with places left' })
  listOpen() {
    return this.tournamentsService.listOpen();
  }

  @Get('registrations/me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'UC-08: List my registrations' })
  @UseGuards(JwtAuthGuard)
  listMyRegistrations(@Req() req: Request & { user: AuthenticatedUser }) {
    return this.tournamentsService.listMyRegistrations(req.user.sub);
  }

  @Post(':id/registrations')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'UC-08: Register the signed-in member' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.MEMBER)
  register(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user: AuthenticatedUser },
    @Body(new ZodValidationPipe(registerTournamentSchema)) dto: RegisterTournamentDto,
  ) {
    return this.tournamentsService.register(id, req.user.sub, dto);
  }

  @Get('match-day')
  @ApiBearerAuth()
  @ApiQuery({ name: 'date', required: false, description: 'YYYY-MM-DD, today by default' })
  @ApiOperation({ summary: 'UC-13: Tournaments of a date with their courts and participants' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  listMatchDay(@Query(new ZodValidationPipe(matchDayQuerySchema)) query: MatchDayQueryDto) {
    return this.tournamentsService.listMatchDay(query.date);
  }

  @Post('registrations/:id/check-in')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'UC-13: Check a participant in, once' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  checkIn(@Param('id', ParseUUIDPipe) id: string) {
    return this.tournamentsService.checkIn(id);
  }

  @Get('admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'UC-18: List every tournament with the courts it holds' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  listAll() {
    return this.tournamentsService.listAll();
  }

  @Post()
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'UC-18: Create a tournament and block its courts; 409 with booking codes on conflict',
  })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  create(@Body(new ZodValidationPipe(createTournamentSchema)) dto: CreateTournamentDto) {
    return this.tournamentsService.create(dto);
  }
}
