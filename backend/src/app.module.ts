import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { RateLimitGuard } from './common/rate-limit/rate-limit.guard';
import { RateLimitModule } from './common/rate-limit/rate-limit.module';
import { LoggerModule } from 'nestjs-pino';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { createLoggerParams } from './common/logging/logger.config';
import { createValidationPipe } from './common/pipes/validation.pipe';
import { DomainEventsModule } from './common/events/domain-events.module';
import { StorageModule } from './common/storage/storage.module';
import { TimeModule } from './common/time/time.module';
import { AppConfigModule } from './config/app-config.module';
import { AppConfigService } from './config/app-config.service';
import { DatabaseModule } from './database/database.module';
import { AccessModule } from './modules/access/access.module';
import { AppAuthModule } from './modules/app-auth/app-auth.module';
import { AppSessionGuard } from './modules/app-auth/guards/app-session.guard';
import { PermissionsGuard } from './modules/access/guards/permissions.guard';
import { CommercialFieldsInterceptor } from './modules/access/interceptors/commercial-fields.interceptor';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { SkusModule } from './modules/skus/skus.module';
import { SkuImportModule } from './modules/sku-import/sku-import.module';
import { SkuPricingModule } from './modules/sku-pricing/sku-pricing.module';
import { CompetitorsImportModule } from './modules/competitors-import/competitors-import.module';
import { PromoTypesModule } from './modules/promo-types/promo-types.module';
import { BotStatusModule } from './modules/bot-status/bot-status.module';
import { MetricsModule } from './modules/metrics/metrics.module';
import { PiModule } from './modules/pi/pi.module';
import { IndexesModule } from './modules/indexes/indexes.module';
import { HistoryImportModule } from './modules/history-import/history-import.module';
import { ReviewModule } from './modules/review/review.module';
import { ExportsModule } from './modules/exports/exports.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { PhotoFeedModule } from './modules/photo-feed/photo-feed.module';
import { PromoHistoryModule } from './modules/promo-history/promo-history.module';
import { WidgetsModule } from './modules/widgets/widgets.module';
import { NotificationTemplatesModule } from './modules/notification-templates/notification-templates.module';
import { OfficeMailModule } from './modules/office-mail/office-mail.module';
import { BotInternalModule } from './modules/bot-internal/bot-internal.module';
import { HealthModule } from './modules/health/health.module';
// locations
import { LocationsModule } from './modules/locations/locations.module';
import { OurStoresModule } from './modules/our-stores/our-stores.module';
import { OperatorsModule } from './modules/operators/operators.module';
import { ParametersModule } from './modules/parameters/parameters.module';
import { RegionsModule } from './modules/regions/regions.module';
import { AdminSessionGuard } from './modules/sessions/guards/admin-session.guard';
import { OriginGuard } from './modules/sessions/guards/origin.guard';
import { SessionsModule } from './modules/sessions/sessions.module';
import { UsersModule } from './modules/users/users.module';
import { RedisModule } from './redis/redis.module';
// waves
import { BasketCompositionModule } from './modules/basket-composition/basket-composition.module';
import { BasketsModule } from './modules/baskets/baskets.module';
import { BasketVersionsModule } from './modules/basket-versions/basket-versions.module';
import { WavesModule } from './modules/waves/waves.module';
import { AssignmentsModule } from './modules/assignments/assignments.module';
import { QueueModule } from './modules/queue/queue.module';
// locks
import { LocksModule } from './modules/locks/locks.module';
import { AppTasksModule } from './modules/app-tasks/app-tasks.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { BotOutboxModule } from './modules/bot-outbox/bot-outbox.module';
// photos
import { PhotosModule } from './modules/photos/photos.module';
// rows
import { AppRowsModule } from './modules/app-rows/app-rows.module';
import { ScanModule } from './modules/scan/scan.module';
import { RowHistoryModule } from './modules/row-history/row-history.module';

@Module({
  imports: [
    RateLimitModule,
    AppConfigModule,
    LoggerModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: createLoggerParams,
    }),
    TimeModule,
    DomainEventsModule,
    StorageModule,
    DatabaseModule,
    RedisModule,
    ParametersModule,
    AuditModule,
    AccessModule,
    SessionsModule,
    AuthModule,
    AppAuthModule,
    RegionsModule,
    UsersModule,
    OperatorsModule,
    BotInternalModule,
    HealthModule,
    // locations
    LocationsModule,
    OurStoresModule,
    // catalog
    CategoriesModule,
    SkusModule,
    SkuImportModule,
    SkuPricingModule,
    CompetitorsImportModule,
    PromoTypesModule,
    NotificationTemplatesModule,
    BotStatusModule,
    MetricsModule,
    PiModule,
    IndexesModule,
    HistoryImportModule,
    ReviewModule,
    ExportsModule,
    DashboardModule,
    PhotoFeedModule,
    // widgets, promo history (BE-7.03, BE-7.04)
    PromoHistoryModule,
    WidgetsModule,
    OfficeMailModule,
    // waves
    BasketCompositionModule,
    BasketsModule,
    BasketVersionsModule,
    WavesModule,
    AssignmentsModule,
    QueueModule,
    // locks
    LocksModule,
    AppTasksModule,
    RealtimeModule,
    BotOutboxModule,
    PhotosModule,
    // rows
    RowHistoryModule,
    AppRowsModule,
    ScanModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_PIPE, useFactory: createValidationPipe },
    // Порядок guard'ов важен: CSRF (Origin) → сессия и principal → права по матрице.
    // Сессия Mini App — свой guard для `/app/**`; внутренний API бота — ServiceTokenGuard на контроллере.
    // BE-6.02: лимит частоты по IP — первым, до разбора сессии.
    { provide: APP_GUARD, useExisting: RateLimitGuard },
    { provide: APP_GUARD, useExisting: OriginGuard },
    { provide: APP_GUARD, useExisting: AdminSessionGuard },
    { provide: APP_GUARD, useExisting: AppSessionGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    // BE-1.07: закупка и оборот вырезаются из всех ответов, кроме админки с правом.
    { provide: APP_INTERCEPTOR, useClass: CommercialFieldsInterceptor },
  ],
})
export class AppModule {}
