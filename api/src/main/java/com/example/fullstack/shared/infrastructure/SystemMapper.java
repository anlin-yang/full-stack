package com.example.fullstack.shared.infrastructure;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface SystemMapper {

    @Select("SELECT 1")
    int ping();
}
