import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('token')
export class TokenEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // AuthGuard tra theo cột này ở mỗi request
  @Index()
  @Column()
  token: string;

  @Column({ name: 'user_id' })
  userId: string;

  @Column({ name: 'expired_at', type: 'timestamp' })
  expiredAt: Date;
}
